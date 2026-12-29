import base64

import pytest
from fastapi.testclient import TestClient

from app import totp
from app.main import app

client = TestClient(app)
RFC_KEY = b"12345678901234567890"
RFC_SECRET = base64.b32encode(RFC_KEY).decode()


@pytest.mark.parametrize(
    ("timestamp", "expected"),
    [
        (59, "94287082"),
        (1111111109, "07081804"),
        (1111111111, "14050471"),
        (1234567890, "89005924"),
        (2000000000, "69279037"),
        (20000000000, "65353130"),
    ],
)
def test_rfc6238_sha1_vectors(timestamp, expected):
    assert totp.hotp(RFC_KEY, totp.counter_at(timestamp), digits=8).otp == expected


@pytest.mark.parametrize(("step", "expected"), [(-2, None), (-1, -1), (0, 0), (1, 1), (2, None)])
def test_verify_window(step, expected):
    now = 1111111111
    code = totp.hotp(RFC_KEY, totp.counter_at(now) + step).otp
    assert totp.verify(RFC_KEY, code, now, window=1) == expected


def test_setup_current_verify_round_trip():
    setup = client.post("/api/totp/setup", json={"account": "a b@x.io"}).json()
    assert setup["otpauth_uri"].startswith("otpauth://totp/TOTP%20Lab:a%20b%40x.io?")
    assert setup["qr_data_url"].startswith("data:image/svg+xml;base64,")

    current = client.get("/api/totp/current", params={"secret": setup["secret"]}).json()
    assert len(current["otp"]) == 6
    assert 1 <= current["seconds_remaining"] <= 30

    result = client.post(
        "/api/totp/verify", json={"secret": setup["secret"], "code": current["otp"]}
    ).json()
    assert result["valid"] is True


def test_secret_accepts_spaces_and_lowercase():
    spaced = " ".join(RFC_SECRET[i : i + 4] for i in range(0, len(RFC_SECRET), 4)).lower()
    assert totp.decode_secret(spaced) == RFC_KEY


@pytest.mark.parametrize("secret", ["", "not base32!", "01890189018901890", "AAAA", "A" * 129])
def test_bad_secret_is_422_with_string_detail(secret):
    response = client.get("/api/totp/current", params={"secret": secret})
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)


@pytest.mark.parametrize("code", ["", "12345", "1234567", "abcdef", "１２３４５６"])
def test_bad_code_is_422_and_does_not_echo_secret(code):
    response = client.post("/api/totp/verify", json={"secret": RFC_SECRET, "code": code})
    assert response.status_code == 422
    assert RFC_SECRET not in response.text
