# =============================================================================
# NexusAdmin — Multi-Stage Dockerfile
# Bundles the Node.js application AND PostgreSQL into a single container.
#
# Build:  docker build -t nexusadmin .
# Run:    docker run -p 5000:5000 \
#           -e SESSION_SECRET=your-secret \
#           -e PGPASSWORD=your-db-password \
#           nexusadmin
#
# Required environment variables (pass at runtime):
#   SESSION_SECRET  — Secret for Express session encryption
#   PGPASSWORD      — PostgreSQL password for the app database user
#
# Optional environment variables:
#   PGUSER          — PostgreSQL username (default: nexusadmin)
#   PGDATABASE      — PostgreSQL database name (default: nexusadmin)
#   DATABASE_URL    — Full connection string (auto-built if not provided)
#   ISSUER_URL      — OpenID Connect issuer URL (default: https://replit.com/oidc)
#
# To persist data across restarts, mount a volume:
#   docker run -v nexus-data:/var/lib/postgresql/data ...
#
# Verify it's running:
#   curl http://localhost:5000/api/health
#   Expected: { "status": "ok", ... } with HTTP 200
# =============================================================================

# --- Stage 1: Install production dependencies ---
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# --- Stage 2: Build the application and run schema migration ---
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- Stage 3: Production image with PostgreSQL ---
FROM node:20-alpine AS production

# Install PostgreSQL and bash (needed for the entrypoint script)
RUN apk add --no-cache postgresql postgresql-contrib bash

# Set non-sensitive defaults — passwords MUST be provided at runtime
ENV NODE_ENV=production
ENV PGDATA=/var/lib/postgresql/data
ENV PGUSER=nexusadmin
ENV PGDATABASE=nexusadmin
ENV PGHOST=localhost
ENV PGPORT=5432

WORKDIR /app

# Copy built application and production dependencies only
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

# Copy migration tooling (drizzle-kit, schema, config)
# These are needed for the first-run schema initialization
COPY --from=build /app/node_modules/.package-lock.json /app/migration-deps/
COPY --from=build /app/package.json /app/package.json
COPY --from=build /app/drizzle.config.ts /app/drizzle.config.ts
COPY --from=build /app/shared /app/shared
COPY --from=build /app/tsconfig.json /app/tsconfig.json
COPY --from=build /app/node_modules /app/node_modules

# Create the entrypoint script
RUN cat <<'ENTRYPOINT_SCRIPT' > /app/entrypoint.sh
#!/bin/bash
set -e

echo "=== NexusAdmin Container Starting ==="

# --- Validate required environment variables ---
if [ -z "$PGPASSWORD" ]; then
  echo "[ERROR] PGPASSWORD environment variable is required."
  echo "  Run with: docker run -e PGPASSWORD=your-password ..."
  exit 1
fi

if [ -z "$SESSION_SECRET" ]; then
  echo "[WARNING] SESSION_SECRET not set. Using an auto-generated value."
  echo "  For production, set: -e SESSION_SECRET=your-secret"
  export SESSION_SECRET=$(head -c 32 /dev/urandom | base64)
fi

# Build DATABASE_URL from components if not explicitly provided
if [ -z "$DATABASE_URL" ]; then
  export DATABASE_URL="postgresql://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT/$PGDATABASE"
fi

# --- Initialize PostgreSQL if data directory is empty ---
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "[postgres] Initializing database cluster..."
  mkdir -p "$PGDATA"
  chown -R postgres:postgres "$PGDATA"
  su postgres -c "initdb -D $PGDATA"

  # Configure authentication: require password (scram-sha-256) for all connections
  cat > "$PGDATA/pg_hba.conf" <<EOF
# TYPE  DATABASE  USER  ADDRESS       METHOD
local   all       all                 scram-sha-256
host    all       all   127.0.0.1/32  scram-sha-256
host    all       all   ::1/128       scram-sha-256
EOF

  # Set password encryption to scram-sha-256 (most secure)
  echo "password_encryption = scram-sha-256" >> "$PGDATA/postgresql.conf"

  # Listen on localhost only (internal to container)
  sed -i "s/#listen_addresses = 'localhost'/listen_addresses = 'localhost'/" "$PGDATA/postgresql.conf"

  # Start PostgreSQL temporarily with trust auth to create the app user
  echo "local all all trust" > "$PGDATA/pg_hba.conf.init"
  cp "$PGDATA/pg_hba.conf" "$PGDATA/pg_hba.conf.final"
  cp "$PGDATA/pg_hba.conf.init" "$PGDATA/pg_hba.conf"

  su postgres -c "pg_ctl -D $PGDATA -l /var/log/postgresql.log start"

  # Create the application database user and database
  su postgres -c "psql -c \"CREATE ROLE $PGUSER WITH LOGIN PASSWORD '$PGPASSWORD';\""
  su postgres -c "psql -c \"CREATE DATABASE $PGDATABASE OWNER $PGUSER;\""

  # Enable pgcrypto extension (required for gen_random_uuid())
  su postgres -c "psql -d $PGDATABASE -c 'CREATE EXTENSION IF NOT EXISTS pgcrypto;'"

  # Switch to secure authentication
  cp "$PGDATA/pg_hba.conf.final" "$PGDATA/pg_hba.conf"
  rm "$PGDATA/pg_hba.conf.init" "$PGDATA/pg_hba.conf.final"
  su postgres -c "pg_ctl -D $PGDATA reload"

  echo "[postgres] Database initialized successfully."

  # Run schema migration on first startup only
  echo "[db] Running initial schema migration..."
  npx drizzle-kit push --force 2>&1 || echo "[db] WARNING: Schema push had issues. Check logs."

else
  # PostgreSQL data already exists — just start the server
  echo "[postgres] Starting PostgreSQL (existing data)..."
  chown -R postgres:postgres "$PGDATA"
  su postgres -c "pg_ctl -D $PGDATA -l /var/log/postgresql.log start"
fi

# Wait for PostgreSQL to be ready
echo "[postgres] Waiting for PostgreSQL to accept connections..."
for i in $(seq 1 30); do
  if su postgres -c "pg_isready -h localhost" > /dev/null 2>&1; then
    echo "[postgres] PostgreSQL is ready."
    break
  fi
  if [ $i -eq 30 ]; then
    echo "[postgres] ERROR: PostgreSQL failed to start within 30 seconds."
    exit 1
  fi
  sleep 1
done

echo "[app] Starting NexusAdmin server on port 5000..."
exec node dist/index.cjs
ENTRYPOINT_SCRIPT

RUN chmod +x /app/entrypoint.sh

# Create PostgreSQL log directory
RUN mkdir -p /var/log && touch /var/log/postgresql.log && chown postgres:postgres /var/log/postgresql.log

# Expose the application port
EXPOSE 5000

# Health check — verifies the Node.js server is responding
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

# Start both PostgreSQL and the application
CMD ["/app/entrypoint.sh"]
