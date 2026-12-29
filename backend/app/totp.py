"""RFC 4226 (HOTP) and RFC 6238 (TOTP) with the standard library only."""

import base64
import hashlib
import hmac
import os
import struct
from dataclasses import dataclass
from urllib.parse import quote, urlencode

PERIOD = 30
DIGITS = 6
SECRET_BYTES = 20
MIN_KEY_BYTES = 10


@dataclass(frozen=True)
class Breakdown:
    counter: int
    counter_hex: str
    hmac_hex: str
    offset: int
    truncated_hex: str
    binary_code: int
    otp: str


def generate_secret() -> str:
    return base64.b32encode(os.urandom(SECRET_BYTES)).decode().rstrip("=")


def normalize_secret(secret: str) -> str:
    return "".join(secret.split()).replace("-", "").upper().rstrip("=")


def decode_secret(secret: str) -> bytes:
    cleaned = normalize_secret(secret)
    padding = "=" * (-len(cleaned) % 8)
    try:
        key = base64.b32decode(cleaned + padding)
    except ValueError as error:
        raise ValueError("Secret is not valid Base32 (use A-Z and 2-7).") from error
    if len(key) < MIN_KEY_BYTES:
        raise ValueError("Secret is too short (need at least 16 Base32 characters).")
    return key


def counter_at(timestamp: float) -> int:
    return int(timestamp // PERIOD)


def hotp(key: bytes, counter: int, digits: int = DIGITS) -> Breakdown:
    message = struct.pack(">Q", counter)
    digest = hmac.new(key, message, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    truncated = digest[offset : offset + 4]
    binary_code = struct.unpack(">I", truncated)[0] & 0x7FFFFFFF
    return Breakdown(
        counter=counter,
        counter_hex=message.hex(),
        hmac_hex=digest.hex(),
        offset=offset,
        truncated_hex=truncated.hex(),
        binary_code=binary_code,
        otp=str(binary_code % 10**digits).zfill(digits),
    )


def verify(key: bytes, code: str, timestamp: float, window: int) -> int | None:
    """Return the matching step offset, or None.

    Every offset is computed and compared, so timing does not reveal which matched.
    """
    current = counter_at(timestamp)
    matched = None
    for step in range(-window, window + 1):
        if current + step < 0:
            continue
        if hmac.compare_digest(hotp(key, current + step).otp, code):
            matched = step
    return matched


def provisioning_uri(secret: str, account: str, issuer: str) -> str:
    label = f"{quote(issuer, safe='')}:{quote(account, safe='')}"
    query = urlencode(
        {
            "secret": secret,
            "issuer": issuer,
            "algorithm": "SHA1",
            "digits": DIGITS,
            "period": PERIOD,
        },
        quote_via=quote,
    )
    return f"otpauth://totp/{label}?{query}"
