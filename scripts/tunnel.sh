#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
API_PORT="${API_PORT:-8100}"
WEB_PORT="${WEB_PORT:-3001}"
ENV_LOCAL="$ROOT_DIR/apps/web/.env.local"
PINGGY_HOST="${PINGGY_HOST:-a.pinggy.io}"
PINGGY_PORT="${PINGGY_PORT:-443}"
KEEP_LOGS_ON_ERROR="${KEEP_LOGS_ON_ERROR:-1}"

PIDS=()
LOGS=()
SUCCESS=0
TUNNEL_URL=""
TUNNEL_LOG=""

cleanup() {
  echo ""
  echo "Завершаю туннели..."
  if [ ${#PIDS[@]} -gt 0 ]; then
    for pid in "${PIDS[@]}"; do
      kill "$pid" 2>/dev/null || true
    done
  fi
  if [ ${#LOGS[@]} -gt 0 ]; then
    if [ "$SUCCESS" -eq 1 ] || [ "$KEEP_LOGS_ON_ERROR" -eq 0 ]; then
      for log in "${LOGS[@]}"; do
        rm -f "$log" 2>/dev/null || true
      done
    else
      echo "Логи pinggy сохранены для диагностики:"
      for log in "${LOGS[@]}"; do
        echo "  $log"
      done
    fi
  fi

  {
    echo "NEXT_PUBLIC_API_URL=http://localhost:$API_PORT"
    echo "NEXT_PUBLIC_WS_URL=ws://localhost:$API_PORT"
  } > "$ENV_LOCAL"
  echo "Восстановил .env.local на localhost. Готово."
}
trap cleanup EXIT INT TERM

wait_for_pinggy_url() {
  local logfile="$1"
  local timeout="${2:-45}"
  local elapsed=0
  local url=""
  while [ $elapsed -lt $timeout ]; do
    url=$(python3 - "$logfile" <<'PY'
import re,sys
path=sys.argv[1]
try:
    data=open(path,'r',encoding='utf-8',errors='ignore').read()
except Exception:
    print("")
    raise SystemExit(0)
matches=re.findall(r'https://[a-zA-Z0-9.-]+\.a\.pinggy\.(?:link|io)', data)
print(matches[-1] if matches else "")
PY
)
    if [ -n "$url" ]; then
      echo "$url"
      return 0
    fi
    sleep 1
    elapsed=$((elapsed + 1))
  done
  echo ""
  return 1
}

wait_for_localtunnel_url() {
  local logfile="$1"
  local timeout="${2:-60}"
  local elapsed=0
  local url=""
  while [ $elapsed -lt $timeout ]; do
    url=$(python3 - "$logfile" <<'PY'
import re,sys
path=sys.argv[1]
try:
    data=open(path,'r',encoding='utf-8',errors='ignore').read()
except Exception:
    print("")
    raise SystemExit(0)
m=re.findall(r'https://[a-z0-9-]+\.loca\.lt', data)
print(m[-1] if m else "")
PY
)
    if [ -n "$url" ]; then
      echo "$url"
      return 0
    fi
    sleep 1
    elapsed=$((elapsed + 1))
  done
  echo ""
  return 1
}

wait_for_public_http() {
  local url="$1"
  local timeout="${2:-90}"
  local elapsed=0
  local code=""
  while [ $elapsed -lt $timeout ]; do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 8 "$url" || true)
    # localtunnel may return 401 reminder page for browsers before password entry.
    if [ "$code" = "401" ] || [ "$code" = "200" ] || [ "$code" = "301" ] || [ "$code" = "302" ]; then
      return 0
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done
  return 1
}

get_loca_lt_password() {
  curl -s --max-time 8 "https://loca.lt/mytunnelpassword" 2>/dev/null || true
}

print_log_tail() {
  local logfile="$1"
  if [ -f "$logfile" ]; then
    tail -n 30 "$logfile" || true
  fi
}

start_pinggy_tunnel() {
  local local_port="$1"
  local log_prefix="$2"
  local log_file=""
  local pid=""
  local url=""

  log_file="$(mktemp "/tmp/${log_prefix}-XXXXXXXX").log"
  LOGS+=("$log_file")

  # Use ssh over 443 to bypass networks that block uncommon ports.
  ssh -p "$PINGGY_PORT" \
    -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null \
    -o ServerAliveInterval=30 \
    -o ExitOnForwardFailure=yes \
    -N -R "0:localhost:${local_port}" "$PINGGY_HOST" >"$log_file" 2>&1 &
  pid=$!
  PIDS+=("$pid")

  url=$(wait_for_pinggy_url "$log_file" 60)
  if [ -z "$url" ]; then
    echo "Ошибка: Pinggy не выдал публичный URL для порта $local_port."
    echo "Лог:"
    print_log_tail "$log_file"
    return 1
  fi

  TUNNEL_URL="$url"
  TUNNEL_LOG="$log_file"
  return 0
}

start_localtunnel() {
  local local_port="$1"
  local log_prefix="$2"
  local log_file=""
  local pid=""
  local url=""

  log_file="$(mktemp "/tmp/${log_prefix}-XXXXXXXX").log"
  LOGS+=("$log_file")

  npx --yes localtunnel --port "$local_port" >"$log_file" 2>&1 &
  pid=$!
  PIDS+=("$pid")

  url=$(wait_for_localtunnel_url "$log_file" 60)
  if [ -z "$url" ]; then
    echo "Ошибка: localtunnel не выдал публичный URL для порта $local_port."
    echo "Лог:"
    print_log_tail "$log_file"
    return 1
  fi

  TUNNEL_URL="$url"
  TUNNEL_LOG="$log_file"
  return 0
}

echo "=== Social WishList — Public Tunnel ==="
echo ""
echo "Приоритет: localtunnel (loca.lt), fallback: Pinggy ($PINGGY_HOST:$PINGGY_PORT)"
echo ""

if ! command -v npx >/dev/null 2>&1; then
  echo "Ошибка: npx не найден. Установи Node.js (npm) и повтори."
  exit 1
fi

if ! command -v ssh >/dev/null 2>&1; then
  echo "Предупреждение: ssh не найден, fallback на Pinggy будет недоступен."
fi

echo "Проверяю локальные сервисы..."
if command -v docker >/dev/null 2>&1; then
  if ! docker info >/dev/null 2>&1; then
    echo "Ошибка: Docker daemon не запущен."
    echo "Открой Docker Desktop и дождись статуса 'Engine running', затем повтори."
    exit 1
  fi
fi
if ! curl -sf "http://localhost:$API_PORT/health/ready" >/dev/null 2>&1; then
  echo "Ошибка: API не запущен на порту $API_PORT"
  echo "Запусти: cd apps/api && source .venv/bin/activate && uvicorn app.main:app --reload --port $API_PORT"
  exit 1
fi
echo "  ✓ API на порту $API_PORT"

if ! curl -sf "http://localhost:$WEB_PORT" >/dev/null 2>&1; then
  echo "Ошибка: Frontend не запущен на порту $WEB_PORT"
  echo "Запусти: cd apps/web && npm run dev -- -p $WEB_PORT"
  exit 1
fi
echo "  ✓ Frontend на порту $WEB_PORT"

echo ""
echo "Запускаю туннель для API (порт $API_PORT)..."
if ! start_localtunnel "$API_PORT" "lt-api"; then
  echo "Пробую fallback через Pinggy..."
  if ! start_pinggy_tunnel "$API_PORT" "pinggy-api"; then
    echo "Ошибка: API туннель не поднялся ни через localtunnel, ни через Pinggy."
    exit 1
  fi
fi
if [ -z "$TUNNEL_URL" ]; then
  echo "Ошибка: API туннель не поднялся."
  exit 1
fi
API_URL="$TUNNEL_URL"
API_LOG="$TUNNEL_LOG"
WS_URL="${API_URL/https:/wss:}"
echo "  API: $API_URL"
echo "  WS:  $WS_URL"

echo ""
echo "Обновляю $ENV_LOCAL..."
EXTRA_LINES=""
if [ -f "$ENV_LOCAL" ]; then
  EXTRA_LINES=$(grep -v '^NEXT_PUBLIC_API_URL=' "$ENV_LOCAL" | grep -v '^NEXT_PUBLIC_WS_URL=' | grep -v '^$' || true)
fi
{
  echo "NEXT_PUBLIC_API_URL=$API_URL"
  echo "NEXT_PUBLIC_WS_URL=$WS_URL"
  if [ -n "$EXTRA_LINES" ]; then
    echo "$EXTRA_LINES"
  fi
} > "$ENV_LOCAL"
echo "  ✓ Готово"

echo ""
echo "╔══════════════════════════════════════════════════╗"
echo "║  Перезапусти Next.js чтобы подхватить новый URL  ║"
echo "║                                                  ║"
echo "║  cd apps/web && npm run dev -- -p $WEB_PORT       ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""
echo "Нажми Enter когда Next.js перезапущен..."
read -r

echo "Запускаю туннель для фронтенда (порт $WEB_PORT)..."
if ! start_localtunnel "$WEB_PORT" "lt-web"; then
  echo "Пробую fallback через Pinggy..."
  if ! start_pinggy_tunnel "$WEB_PORT" "pinggy-web"; then
    echo "Ошибка: Frontend туннель не поднялся ни через localtunnel, ни через Pinggy."
    exit 1
  fi
fi
FRONTEND_URL="$TUNNEL_URL"
WEB_LOG="$TUNNEL_LOG"
echo "  Frontend: $FRONTEND_URL"

echo "Проверяю, что публичная ссылка отвечает..."
if wait_for_public_http "$FRONTEND_URL" 120; then
  echo "  ✓ Публичный URL отвечает"
else
  echo "Ошибка: публичный frontend URL не отвечает:"
  echo "  $FRONTEND_URL"
  echo ""
  echo "Лог frontend туннеля:"
  print_log_tail "$WEB_LOG"
  exit 1
fi

LT_PASSWORD=""
if [[ "$FRONTEND_URL" == *".loca.lt" ]]; then
  LT_PASSWORD="$(get_loca_lt_password)"
fi

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║                                                          ║"
echo "║  Все туннели запущены!                                   ║"
echo "║                                                          ║"
echo "║  API:      $API_URL"
echo "║  Frontend: $FRONTEND_URL"
echo "║                                                          ║"
if [ -n "$LT_PASSWORD" ]; then
echo "║  Tunnel Password: $LT_PASSWORD"
echo "║  (введите на странице loca.lt при первом входе)          ║"
echo "║                                                          ║"
fi
echo "║  Отправь эту ссылку друзьям:                             ║"
echo "║  $FRONTEND_URL"
echo "║                                                          ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""
echo "Ctrl+C чтобы остановить туннели."
echo ""

SUCCESS=1
wait
