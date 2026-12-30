FROM rust:1-slim-bookworm AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src src
RUN cargo build --release --locked

FROM debian:bookworm-slim
COPY --from=build /src/target/release/totp-lab /usr/local/bin/totp-lab
ENV HOST=0.0.0.0
USER nobody
EXPOSE 8000
CMD ["totp-lab"]
