use axum::body::{to_bytes, Body};
use axum::http::{Request, StatusCode};
use serde_json::{json, Value};
use totp_lab::{api::router, totp};
use tower::ServiceExt;

const RFC_KEY: &[u8] = b"12345678901234567890";
const RFC_SECRET: &str = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

async fn call(method: &str, uri: &str, body: Option<Value>) -> (StatusCode, Value) {
    let request = Request::builder()
        .method(method)
        .uri(uri)
        .header("content-type", "application/json")
        .body(body.map_or_else(Body::empty, |value| Body::from(value.to_string())))
        .unwrap();
    let response = router().oneshot(request).await.unwrap();
    let status = response.status();
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    (status, serde_json::from_slice(&bytes).unwrap())
}

#[test]
fn rfc6238_sha1_vectors() {
    for (time, expected) in [
        (59.0, "94287082"),
        (1111111109.0, "07081804"),
        (1111111111.0, "14050471"),
        (1234567890.0, "89005924"),
        (2000000000.0, "69279037"),
        (20000000000.0, "65353130"),
    ] {
        let counter = totp::counter_at(time).unwrap() as u64;
        assert_eq!(totp::hotp(RFC_KEY, counter, 8).otp, expected);
    }
}

#[test]
fn verify_window() {
    let current = 1111111111 / 30;
    for (step, expected) in [
        (-2, None),
        (-1, Some(-1)),
        (0, Some(0)),
        (1, Some(1)),
        (2, None),
    ] {
        let code = totp::hotp(RFC_KEY, (current + step) as u64, 6).otp;
        assert_eq!(totp::verify(RFC_KEY, &code, current, 1), expected);
    }
}

#[test]
fn secret_accepts_spaces_and_lowercase() {
    let spaced = "gezd gnbv gy3t qojq gezd gnbv gy3t qojq";
    assert_eq!(totp::decode_secret(spaced).unwrap(), RFC_KEY);
}

#[tokio::test]
async fn setup_current_verify_round_trip() {
    let (_, setup) = call(
        "POST",
        "/api/totp/setup",
        Some(json!({"account": "a b@x.io"})),
    )
    .await;
    let uri = setup["otpauth_uri"].as_str().unwrap();
    assert!(uri.starts_with("otpauth://totp/TOTP%20Lab:a%20b%40x.io?"));
    let secret = setup["secret"].as_str().unwrap();
    assert_eq!(secret.len(), 32);

    let path = format!("/api/totp/current?secret={secret}");
    let (_, current) = call("GET", &path, None).await;
    let request = json!({"secret": secret, "code": current["otp"]});
    let (_, result) = call("POST", "/api/totp/verify", Some(request)).await;
    assert_eq!(result["valid"], true);
}

#[tokio::test]
async fn bad_input_is_422_and_does_not_echo_the_secret() {
    for secret in ["", "not-base32!", "AAAA", &"A".repeat(129)] {
        let (status, body) = call("GET", &format!("/api/totp/current?secret={secret}"), None).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert!(body["detail"].is_string());
    }
    for code in ["", "12345", "1234567", "abcdef", "１２３４５６"] {
        let request = json!({"secret": RFC_SECRET, "code": code});
        let (status, body) = call("POST", "/api/totp/verify", Some(request)).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert!(!body.to_string().contains(RFC_SECRET));
    }
}
