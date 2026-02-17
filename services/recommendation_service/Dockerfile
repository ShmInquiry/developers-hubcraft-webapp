# Rust Recommendation Service — Multi-stage Dockerfile
FROM rust:1.75-alpine AS builder
RUN apk add --no-cache musl-dev pkgconfig openssl-dev openssl-libs-static
WORKDIR /app
COPY Cargo.toml Cargo.lock* ./
COPY src ./src
RUN cargo build --release

FROM alpine:3.19 AS runtime
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /app/target/release/recommendation_service ./
EXPOSE 3001
CMD ["./recommendation_service"]
