import base64
import io
import time
from dataclasses import asdict
from typing import Annotated

import qrcode
from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from qrcode.image.svg import SvgPathFillImage

from . import totp
from .schemas import (
    CurrentResponse,
    SetupRequest,
    SetupResponse,
    VerifyRequest,
    VerifyResponse,
)

app = FastAPI(title="TOTP Lab")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def no_store(request: Request, call_next):
    response: Response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
    # Field names and messages only: the default body echoes input, which can hold the secret.
    detail = "; ".join(f"{item['loc'][-1]}: {item['msg']}" for item in error.errors())
    return JSONResponse(status_code=422, content={"detail": detail})


def key_or_422(secret: str) -> bytes:
    try:
        return totp.decode_secret(secret)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


def qr_data_url(text: str) -> str:
    buffer = io.BytesIO()
    qrcode.make(text, image_factory=SvgPathFillImage, border=2).save(buffer)
    return "data:image/svg+xml;base64," + base64.b64encode(buffer.getvalue()).decode()


@app.post("/api/totp/setup", response_model=SetupResponse)
def setup(body: SetupRequest) -> SetupResponse:
    secret = totp.generate_secret()
    uri = totp.provisioning_uri(secret, body.account, body.issuer)
    return SetupResponse(secret=secret, otpauth_uri=uri, qr_data_url=qr_data_url(uri))


@app.get("/api/totp/current", response_model=CurrentResponse)
def current(secret: Annotated[str, Query(min_length=1, max_length=128)]) -> CurrentResponse:
    key = key_or_422(secret)
    now = time.time()
    return CurrentResponse(
        **asdict(totp.hotp(key, totp.counter_at(now))),
        period=totp.PERIOD,
        seconds_remaining=totp.PERIOD - int(now) % totp.PERIOD,
        server_time=now,
        unix_time=int(now),
    )


@app.post("/api/totp/verify", response_model=VerifyResponse)
def verify(body: VerifyRequest) -> VerifyResponse:
    matched = totp.verify(key_or_422(body.secret), body.code, time.time(), body.window)
    return VerifyResponse(valid=matched is not None, matched_offset=matched, window=body.window)
