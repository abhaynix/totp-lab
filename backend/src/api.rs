//! HTTP contract: `setup`, `current` and `verify`.

use std::time::{SystemTime, UNIX_EPOCH};

use axum::extract::rejection::JsonRejection;
use axum::extract::Query;
use axum::http::{header, HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use base64::Engine;
use qrcode::render::svg;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use tower_http::cors::CorsLayer;
use tower_http::set_header::SetResponseHeaderLayer;

use crate::totp::{self, Breakdown, DIGITS, PERIOD};

const DEFAULT_ACCOUNT: &str = "student@totp.lab";
const DEFAULT_ISSUER: &str = "TOTP Lab";
const MAX_NAME: usize = 64;
const MAX_SECRET: usize = 128;
const MAX_WINDOW: i64 = 2;

/// Error messages name fields only and never echo input, which can hold the secret.
pub struct ApiError(StatusCode, String);

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "detail": self.1 }))).into_response()
    }
}

fn invalid(message: impl Into<String>) -> ApiError {
    ApiError(StatusCode::UNPROCESSABLE_ENTITY, message.into())
}

fn internal(message: &str) -> ApiError {
    ApiError(StatusCode::INTERNAL_SERVER_ERROR, message.into())
}

#[derive(Serialize)]
struct SetupResponse {
    secret: String,
    otpauth_uri: String,
    qr_data_url: String,
}

#[derive(Serialize)]
struct CurrentResponse {
    #[serde(flatten)]
    breakdown: Breakdown,
    period: u32,
    seconds_remaining: u64,
    server_time: f64,
    unix_time: u64,
}

#[derive(Serialize)]
struct VerifyResponse {
    valid: bool,
    matched_offset: Option<i64>,
    window: i64,
}

#[derive(Deserialize)]
struct CurrentQuery {
    secret: Option<String>,
}

pub fn router() -> Router {
    let cors = CorsLayer::new()
        .allow_origin([
            HeaderValue::from_static("http://localhost:5173"),
            HeaderValue::from_static("http://127.0.0.1:5173"),
        ])
        .allow_methods([Method::GET, Method::POST])
        .allow_headers([header::CONTENT_TYPE]);
    let no_store = SetResponseHeaderLayer::overriding(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store"),
    );
    Router::new()
        .route("/api/totp/setup", post(setup))
        .route("/api/totp/current", get(current))
        .route("/api/totp/verify", post(verify))
        .layer(no_store)
        .layer(cors)
}

fn object(
    body: Result<Json<Value>, JsonRejection>,
    allowed: &[&str],
) -> Result<Map<String, Value>, ApiError> {
    let Ok(Json(Value::Object(fields))) = body else {
        return Err(invalid("body: expected a JSON object"));
    };
    if fields.keys().any(|key| !allowed.contains(&key.as_str())) {
        return Err(invalid("body: unknown field"));
    }
    Ok(fields)
}

fn name(fields: &Map<String, Value>, key: &str, default: &str) -> Result<String, ApiError> {
    let Some(value) = fields.get(key) else {
        return Ok(default.to_string());
    };
    let text = value.as_str().map(str::trim).unwrap_or_default();
    if text.is_empty() || text.chars().count() > MAX_NAME || text.contains(':') {
        return Err(invalid(format!(
            "{key}: use 1 to {MAX_NAME} characters without a colon"
        )));
    }
    Ok(text.to_string())
}

fn key_from(secret: Option<&str>) -> Result<Vec<u8>, ApiError> {
    let secret = secret.unwrap_or_default();
    if secret.is_empty() || secret.chars().count() > MAX_SECRET {
        return Err(invalid(format!("secret: use 1 to {MAX_SECRET} characters")));
    }
    totp::decode_secret(secret).map_err(invalid)
}

fn now() -> Result<f64, ApiError> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs_f64())
        .map_err(|_| internal("The server clock is before 1970."))
}

fn step_at(time: f64) -> Result<u64, ApiError> {
    totp::counter_at(time)
        .and_then(|counter| u64::try_from(counter).ok())
        .ok_or_else(|| internal("The server clock is out of range."))
}

fn qr_data_url(text: &str) -> Result<String, ApiError> {
    let image = qrcode::QrCode::new(text)
        .map_err(|_| internal("The QR code could not be made."))?
        .render::<svg::Color>()
        .build();
    let encoded = base64::engine::general_purpose::STANDARD.encode(image);
    Ok(format!("data:image/svg+xml;base64,{encoded}"))
}

async fn setup(body: Result<Json<Value>, JsonRejection>) -> Result<impl IntoResponse, ApiError> {
    let fields = object(body, &["account", "issuer"])?;
    let account = name(&fields, "account", DEFAULT_ACCOUNT)?;
    let issuer = name(&fields, "issuer", DEFAULT_ISSUER)?;
    let secret = totp::generate_secret().map_err(|_| internal("No random source."))?;
    let otpauth_uri = totp::provisioning_uri(&secret, &account, &issuer);
    let qr_data_url = qr_data_url(&otpauth_uri)?;
    Ok(Json(SetupResponse {
        secret,
        otpauth_uri,
        qr_data_url,
    }))
}

async fn current(Query(query): Query<CurrentQuery>) -> Result<impl IntoResponse, ApiError> {
    let key = key_from(query.secret.as_deref())?;
    let time = now()?;
    let unix_time = time as u64;
    Ok(Json(CurrentResponse {
        breakdown: totp::hotp(&key, step_at(time)?, DIGITS),
        period: PERIOD,
        seconds_remaining: u64::from(PERIOD) - unix_time % u64::from(PERIOD),
        server_time: time,
        unix_time,
    }))
}

async fn verify(body: Result<Json<Value>, JsonRejection>) -> Result<impl IntoResponse, ApiError> {
    let fields = object(body, &["secret", "code", "window"])?;
    let code = fields
        .get("code")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if code.len() != DIGITS as usize || !code.bytes().all(|b| b.is_ascii_digit()) {
        return Err(invalid("code: use exactly 6 digits"));
    }
    let window = match fields.get("window") {
        None => 1,
        Some(value) => value
            .as_i64()
            .filter(|window| (0..=MAX_WINDOW).contains(window))
            .ok_or_else(|| invalid("window: use 0, 1 or 2"))?,
    };
    let key = key_from(fields.get("secret").and_then(Value::as_str))?;
    let current = i64::try_from(step_at(now()?)?).map_err(|_| internal("Clock out of range."))?;
    let matched_offset = totp::verify(&key, code, current, window);
    Ok(Json(VerifyResponse {
        valid: matched_offset.is_some(),
        matched_offset,
        window,
    }))
}
