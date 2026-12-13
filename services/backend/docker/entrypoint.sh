#!/bin/sh
set -eu

APP_DIR=/var/www/html
STORAGE_APP="${APP_DIR}/storage/app"
SECRETS_DIR="${SECRETS_DIR:-/secrets}"
PUBLIC_SHARE="${PUBLIC_SHARE:-/shared/public}"

mkdir -p "$STORAGE_APP" "${APP_DIR}/storage/framework/cache" \
  "${APP_DIR}/storage/framework/sessions" "${APP_DIR}/storage/framework/views" \
  "${APP_DIR}/storage/logs" "${APP_DIR}/bootstrap/cache" \
  "$SECRETS_DIR" "$PUBLIC_SHARE" 2>/dev/null || true

# Persist APP_KEY across restarts (bn_secrets volume)
if [ -z "${APP_KEY:-}" ] || [ "$APP_KEY" = "base64:" ]; then
  if [ -f "${SECRETS_DIR}/app.key" ] && [ -s "${SECRETS_DIR}/app.key" ]; then
    export APP_KEY="$(cat "${SECRETS_DIR}/app.key")"
    echo "Loaded APP_KEY from ${SECRETS_DIR}/app.key"
  else
    KEY="$(php -r "echo 'base64:'.base64_encode(random_bytes(32));")"
    printf '%s' "$KEY" > "${SECRETS_DIR}/app.key"
    export APP_KEY="$KEY"
    echo "Generated APP_KEY → ${SECRETS_DIR}/app.key"
  fi
else
  # Explicit env wins; keep volume in sync for restarts without the env var
  printf '%s' "$APP_KEY" > "${SECRETS_DIR}/app.key"
fi

# Persist BN_INTERNAL_TOKEN for Laravel ↔ player (shared /secrets volume)
if [ -z "${BN_INTERNAL_TOKEN:-}" ]; then
  if [ -f "${SECRETS_DIR}/bn_internal_token" ] && [ -s "${SECRETS_DIR}/bn_internal_token" ]; then
    export BN_INTERNAL_TOKEN="$(cat "${SECRETS_DIR}/bn_internal_token")"
    echo "Loaded BN_INTERNAL_TOKEN from ${SECRETS_DIR}/bn_internal_token"
  else
    TOK="$(php -r "echo bin2hex(random_bytes(24));")"
    printf '%s' "$TOK" > "${SECRETS_DIR}/bn_internal_token"
    export BN_INTERNAL_TOKEN="$TOK"
    echo "Generated BN_INTERNAL_TOKEN → ${SECRETS_DIR}/bn_internal_token"
  fi
else
  printf '%s' "$BN_INTERNAL_TOKEN" > "${SECRETS_DIR}/bn_internal_token"
fi

# Readable across backend + player containers; volume is not host-public
chmod 755 "$SECRETS_DIR" 2>/dev/null || true
chmod 644 "${SECRETS_DIR}/app.key" "${SECRETS_DIR}/bn_internal_token" 2>/dev/null || true

# Wait for database (fail boot if unreachable)
if [ "${DB_CONNECTION:-mysql}" = "mysql" ]; then
  echo "Waiting for database ${DB_HOST:-database}..."
  i=0
  while [ "$i" -lt 60 ]; do
    if php -r "try { new PDO('mysql:host='.getenv('DB_HOST').';port='.(getenv('DB_PORT')?:3306).';dbname='.getenv('DB_DATABASE'), getenv('DB_USERNAME'), getenv('DB_PASSWORD')); exit(0);} catch (Throwable \$e) { exit(1);}" 2>/dev/null; then
      echo "Database ready"
      break
    fi
    i=$((i + 1))
    if [ "$i" -ge 60 ]; then
      echo "ERROR: database not reachable after 120s"
      exit 1
    fi
    sleep 2
  done
fi

# Non-destructive migrations (fail boot if migrate fails after DB is up)
php artisan migrate --force --no-interaction

# Sync public assets for nginx sidecar (Portainer – no host source tree)
if [ -d "${APP_DIR}/public" ]; then
  cp -a "${APP_DIR}/public/." "${PUBLIC_SHARE}/" 2>/dev/null || true
fi

# Cache config when installed / production (APP_KEY / tokens already in env)
if [ "${APP_ENV:-production}" = "production" ]; then
  php artisan config:cache 2>/dev/null || true
  php artisan route:cache 2>/dev/null || true
fi

chown -R www-data:www-data "${APP_DIR}/storage" "${APP_DIR}/bootstrap/cache" 2>/dev/null || true

exec docker-php-entrypoint php-fpm
