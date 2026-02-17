# User Management Service — Multi-stage Dockerfile
#
# Builds the Rust binary in a builder stage with all dependencies,
# then copies just the binary into a minimal Alpine runtime image.
#
# Build: docker build -t user-management .
# Run:   docker run -e DATABASE_URL=... -p 3004:3004 user-management

FROM rust:1.75-alpine AS builder
# Install build dependencies for OpenSSL and PostgreSQL native TLS
RUN apk add --no-cache musl-dev pkgconfig openssl-dev openssl-libs-static
WORKDIR /app
COPY Cargo.toml Cargo.lock* ./
COPY src ./src
RUN cargo build --release

FROM alpine:3.19 AS runtime
# Install CA certificates for TLS connections to PostgreSQL
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /app/target/release/user_management ./
EXPOSE 3004
CMD ["./user_management"]
