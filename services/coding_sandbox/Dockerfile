# Rust Coding Sandbox — Multi-stage Dockerfile
# NOTE: This container needs Python3 and Node.js installed
# to execute student code submissions.
FROM rust:1.75-alpine AS builder
RUN apk add --no-cache musl-dev pkgconfig
WORKDIR /app
COPY Cargo.toml Cargo.lock* ./
COPY src ./src
RUN cargo build --release

FROM alpine:3.19 AS runtime
RUN apk add --no-cache ca-certificates python3 nodejs
WORKDIR /app
COPY --from=builder /app/target/release/coding_sandbox ./
EXPOSE 3002
CMD ["./coding_sandbox"]
