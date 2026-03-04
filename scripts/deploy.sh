#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Social WishList — deployment helper
# Usage:
#   ./scripts/deploy.sh api     — deploy API to Fly.io
#   ./scripts/deploy.sh web     — deploy frontend to Vercel
#   ./scripts/deploy.sh all     — deploy both
# ============================================================

RED='\033[0;31m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

info()  { echo -e "${CYAN}[info]${NC}  $*"; }
ok()    { echo -e "${GREEN}[ok]${NC}    $*"; }
fail()  { echo -e "${RED}[fail]${NC}  $*"; exit 1; }

deploy_api() {
    info "Deploying API to Fly.io..."
    command -v fly >/dev/null 2>&1 || fail "flyctl not installed. Run: brew install flyctl"

    cd "$(dirname "$0")/../apps/api"

    if ! fly status >/dev/null 2>&1; then
        info "First deploy — creating app on Fly.io..."
        fly launch --no-deploy --copy-config --yes
        info "Set your secrets now:"
        echo ""
        echo "  fly secrets set \\"
        echo "    SECRET_KEY=\"$(openssl rand -base64 32)\" \\"
        echo '    DATABASE_URL="postgresql+asyncpg://USER:PASS@HOST/DB?ssl=require" \'
        echo '    REDIS_URL="rediss://default:PASS@HOST:6379" \'
        echo '    CORS_ORIGINS="https://YOUR-APP.vercel.app"'
        echo ""
        info "After setting secrets, run: fly deploy"
        return
    fi

    fly deploy
    ok "API deployed. URL: https://$(fly status --json 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin).get("Name","wishlist-api"))' 2>/dev/null || echo 'wishlist-api').fly.dev"
}

deploy_web() {
    info "Deploying frontend to Vercel..."
    command -v npx >/dev/null 2>&1 || fail "Node.js / npx not found"

    cd "$(dirname "$0")/../apps/web"

    info "Make sure these env vars are set in Vercel project settings:"
    echo "  NEXT_PUBLIC_API_URL = https://YOUR-APP.fly.dev"
    echo "  NEXT_PUBLIC_WS_URL  = wss://YOUR-APP.fly.dev"
    echo ""

    npx vercel --prod
    ok "Frontend deployed to Vercel."
}

case "${1:-help}" in
    api) deploy_api ;;
    web) deploy_web ;;
    all) deploy_api && deploy_web ;;
    *)
        echo "Usage: $0 {api|web|all}"
        echo ""
        echo "  api  — deploy API to Fly.io"
        echo "  web  — deploy frontend to Vercel"
        echo "  all  — deploy both"
        ;;
esac
