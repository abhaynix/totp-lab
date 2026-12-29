from pydantic import BaseModel, ConfigDict, Field


class SetupRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    account: str = Field("student@totp.lab", min_length=1, max_length=64, pattern=r"^[^:]+$")
    issuer: str = Field("TOTP Lab", min_length=1, max_length=64, pattern=r"^[^:]+$")


class SetupResponse(BaseModel):
    secret: str
    otpauth_uri: str
    qr_data_url: str


class CurrentResponse(BaseModel):
    otp: str
    period: int
    seconds_remaining: int
    server_time: float
    unix_time: int
    counter: int
    counter_hex: str
    hmac_hex: str
    offset: int
    truncated_hex: str
    binary_code: int


class VerifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    secret: str = Field(min_length=1, max_length=128)
    code: str = Field(pattern=r"^[0-9]{6}$")
    window: int = Field(1, ge=0, le=2)


class VerifyResponse(BaseModel):
    valid: bool
    matched_offset: int | None
    window: int
