//! RFC 4226 (HOTP) and RFC 6238 (TOTP).

use hmac::{Hmac, KeyInit, Mac};
use sha1::Sha1;
use subtle::ConstantTimeEq;

pub const PERIOD: u32 = 30;
pub const DIGITS: u32 = 6;
const SECRET_BYTES: usize = 20;
const MIN_KEY_BYTES: usize = 10;
const BASE32: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

const NOT_BASE32: &str = "Secret is not valid Base32 (use A-Z and 2-7).";
const TOO_SHORT: &str = "Secret is too short (need at least 16 Base32 characters).";

#[derive(Debug, serde::Serialize)]
pub struct Breakdown {
    pub counter: u64,
    pub counter_hex: String,
    pub hmac_hex: String,
    pub offset: usize,
    pub truncated_hex: String,
    pub binary_code: u32,
    pub otp: String,
}

pub fn generate_secret() -> Result<String, getrandom::Error> {
    let mut key = [0u8; SECRET_BYTES];
    getrandom::fill(&mut key)?;
    Ok(base32_encode(&key))
}

fn base32_encode(data: &[u8]) -> String {
    let mut out = String::new();
    let (mut buffer, mut bits) = (0u32, 0u32);
    for &byte in data {
        buffer = (buffer << 8) | u32::from(byte);
        bits += 8;
        while bits >= 5 {
            bits -= 5;
            out.push(char::from(BASE32[(buffer >> bits) as usize & 31]));
        }
    }
    if bits > 0 {
        out.push(char::from(BASE32[(buffer << (5 - bits)) as usize & 31]));
    }
    out
}

pub fn normalize_secret(secret: &str) -> String {
    // U+001C to U+001F count as whitespace in the Python original.
    let joined: String = secret
        .chars()
        .filter(|c| !c.is_whitespace() && !('\u{1c}'..='\u{1f}').contains(c) && *c != '-')
        .collect();
    joined.to_uppercase().trim_end_matches('=').to_string()
}

pub fn decode_secret(secret: &str) -> Result<Vec<u8>, &'static str> {
    let cleaned = normalize_secret(secret);
    // These remainders cannot come from whole bytes.
    if matches!(cleaned.len() % 8, 1 | 3 | 6) {
        return Err(NOT_BASE32);
    }
    let mut key = Vec::new();
    let (mut buffer, mut bits) = (0u32, 0u32);
    for byte in cleaned.bytes() {
        let value = BASE32.iter().position(|&c| c == byte).ok_or(NOT_BASE32)?;
        buffer = ((buffer << 5) | value as u32) & 0xfff;
        bits += 5;
        if bits >= 8 {
            bits -= 8;
            key.push((buffer >> bits) as u8);
        }
    }
    if key.len() < MIN_KEY_BYTES {
        return Err(TOO_SHORT);
    }
    Ok(key)
}

/// Floor division by the period, rounded the same way as Python's float `//`.
pub fn counter_at(timestamp: f64) -> Option<i64> {
    if !timestamp.is_finite() {
        return None;
    }
    let period = f64::from(PERIOD);
    let remainder = timestamp % period;
    let mut quotient = (timestamp - remainder) / period;
    if remainder < 0.0 {
        quotient -= 1.0;
    }
    let mut floored = quotient.floor();
    if quotient - floored > 0.5 {
        floored += 1.0;
    }
    (floored >= i64::MIN as f64 && floored < i64::MAX as f64).then_some(floored as i64)
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// `digits` must be at most 9, so that `10^digits` fits in 32 bits.
pub fn hotp(key: &[u8], counter: u64, digits: u32) -> Breakdown {
    let message = counter.to_be_bytes();
    // INFALLIBLE: HMAC accepts a key of any length.
    let mut mac = Hmac::<Sha1>::new_from_slice(key).expect("HMAC key");
    mac.update(&message);
    let digest: [u8; 20] = mac.finalize().into_bytes().into();
    let offset = usize::from(digest[19] & 0x0f);
    let truncated = [
        digest[offset],
        digest[offset + 1],
        digest[offset + 2],
        digest[offset + 3],
    ];
    let binary_code = u32::from_be_bytes(truncated) & 0x7fff_ffff;
    Breakdown {
        counter,
        counter_hex: hex(&message),
        hmac_hex: hex(&digest),
        offset,
        truncated_hex: hex(&truncated),
        binary_code,
        otp: format!(
            "{:0width$}",
            binary_code % 10u32.pow(digits),
            width = digits as usize
        ),
    }
}

/// Returns the matching step offset.
///
/// Every offset is computed and compared, so timing does not reveal which matched.
pub fn verify(key: &[u8], code: &str, current: i64, window: i64) -> Option<i64> {
    let mut matched = None;
    for step in -window..=window {
        let Some(counter) = current
            .checked_add(step)
            .and_then(|c| u64::try_from(c).ok())
        else {
            continue;
        };
        let expected = hotp(key, counter, DIGITS).otp;
        if bool::from(expected.as_bytes().ct_eq(code.as_bytes())) {
            matched = Some(step);
        }
    }
    matched
}

fn quote(text: &str) -> String {
    text.bytes()
        .map(|byte| {
            if byte.is_ascii_alphanumeric() || b"_.-~".contains(&byte) {
                char::from(byte).to_string()
            } else {
                format!("%{byte:02X}")
            }
        })
        .collect()
}

pub fn provisioning_uri(secret: &str, account: &str, issuer: &str) -> String {
    let (secret, account, issuer) = (quote(secret), quote(account), quote(issuer));
    format!(
        "otpauth://totp/{issuer}:{account}?secret={secret}&issuer={issuer}\
         &algorithm=SHA1&digits={DIGITS}&period={PERIOD}"
    )
}
