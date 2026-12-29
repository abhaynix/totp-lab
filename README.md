# TOTP Lab

A learning authenticator for TOTP (RFC 6238). A Rust (axum) server computes the codes with the RustCrypto
`hmac` and `sha1` crates; React shows the live code, verification, and every step of the math.

## Requirements

- Rust (current stable)
- Node.js 20.19+ or 22.12+

## Run the backend

```bash
cd backend
cargo run --release
```

The API listens on http://127.0.0.1:8000. Set `PORT` to change the port.

## Run the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. To use a different API address, set `VITE_API_URL`.

## Checks

```bash
cd backend && cargo clippy --all-targets -- -D warnings && cargo test
cd frontend && npm run lint && npm run build
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/totp/setup` | New secret, `otpauth://` URI, QR code (SVG data URL) |
| GET | `/api/totp/current?secret=` | Current code, seconds remaining, math breakdown |
| POST | `/api/totp/verify` | Check a code with `window` 0 to 2 (default 1) |

## Not for production authentication

This app is for learning on localhost. Before real use, change these:

- The secret travels to the server in each request, and `current` puts it in the query string.
  A real system stores the secret encrypted on the server and never returns it after enrollment.
- There is no replay protection. RFC 6238 section 5.2 requires that an accepted code is not
  accepted a second time.
- There is no rate limit on verification.
