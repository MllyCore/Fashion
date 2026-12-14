#!/usr/bin/env bash
# ATELIER.OS — To'liq sinov to'plami
# ==================================
#
# Har sinov **toza server** bilan boshlanadi. Sababi: birinchi kirgan
# foydalanuvchi admin bo'ladi, demo ma'lumotlar esa yo'q. Server
# xotirasi saqlanib qolsa, keyingi yugurishda "admin" boshqa odam
# bo'lib, testlar 401 bilan yiqiladi.
#
# Ishga tushirish:  bash scripts/test-hammasi.sh
# Natija: 0 = hammasi o'tdi.

set -u
cd "$(dirname "$0")/.." || exit 1

API_PORT="${API_PORT:-3999}"
API_PORT_B="$((API_PORT + 1))"
MOCK_PORT="${MOCK_PORT:-4001}"
FAIL=0
PIDS=()

tozala() {
  for p in "${PIDS[@]:-}"; do
    kill "$p" 2>/dev/null
  done
  wait 2>/dev/null
}
trap tozala EXIT

kutish() {  # $1=url $2=nomi
  for _ in $(seq 1 120); do
    if curl -sf -m 2 "$1" >/dev/null 2>&1; then return 0; fi
    sleep 0.5
  done
  echo "  ✗ $2 ko'tarilmadi"
  return 1
}

# Portlar bo'sh bo'lsin
if command -v lsof >/dev/null 2>&1; then
  lsof -ti:"$API_PORT" 2>/dev/null | xargs -r kill -9 2>/dev/null
  lsof -ti:"$API_PORT_B" 2>/dev/null | xargs -r kill -9 2>/dev/null
  lsof -ti:"$MOCK_PORT" 2>/dev/null | xargs -r kill -9 2>/dev/null
fi
sleep 1

echo "════════ 1/3 TAYYORGARLIK ════════"
echo "  tsc --noEmit (src + api)..."
if ! npx tsc --noEmit; then
  echo "  ✗ TypeScript xatolari"
  exit 1
fi
echo "  ✅ tsc toza"

echo "════════ 2/3 MOCK ZAVOD ════════"
PORT="$MOCK_PORT" node scripts/mock-zavod.mjs >/tmp/mock-zavod.log 2>&1 &
PIDS+=($!)
kutish "http://127.0.0.1:$MOCK_PORT/salomatlik" "Mock zavod" || exit 1
echo "  ✅ Mock zavod: :$MOCK_PORT"

echo "════════ 3/3 API SERVER ════════"
PORT="$API_PORT" \
FACTORY_URL="http://127.0.0.1:$MOCK_PORT" \
FACTORY_API_KEY="atk_test_kalit_123" \
ATELIER_SIR="sinov-sir-$RANDOM$RANDOM-$RANDOM$RANDOM-pad" \
  npx vite-node scripts/api-server.mjs >/tmp/atelier-api.log 2>&1 &
PIDS+=($!)
kutish "http://127.0.0.1:$API_PORT/api/ish?yol=salomatlik" "API server" || exit 1
echo "  ✅ API: :$API_PORT"

server_kotar() {  # $1=port $2=log
  PORT="$1" \
  FACTORY_URL="http://127.0.0.1:$MOCK_PORT" \
  FACTORY_API_KEY="atk_test_kalit_123" \
  ATELIER_SIR="sinov-sir-$RANDOM$RANDOM-$RANDOM$RANDOM-$1-pad" \
    npx vite-node scripts/api-server.mjs >"$2" 2>&1 &
  PIDS+=($!)
  kutish "http://127.0.0.1:$1/api/ish?yol=salomatlik" "API server :$1"
}

echo
echo "════════ SINOV A: ASOSIY API (98) — toza server :$API_PORT ════════"
if ATELIER_API="http://127.0.0.1:$API_PORT" npx vite-node scripts/test-api-e2e.mjs; then
  echo "  ✅ A o'tdi"
else
  echo "  ✗ A yiqildi"
  FAIL=1
fi

# B sinovi A bilan bir serverda ishlamaydi: A admin yaratib qo'yadi,
# B esa yangi foydalanuvchi qo'sha olmaydi (403). Shuning uchun toza server.
echo
echo "════════ SINOV B: ZAVOD INTEGRATSIYASI (43) — toza server :$API_PORT_B ════════"
server_kotar "$API_PORT_B" /tmp/atelier-api-b.log || exit 1
echo "  ✅ API: :$API_PORT_B"

if ATELIER_API="http://127.0.0.1:$API_PORT_B" MOCK_ZAVOD="http://127.0.0.1:$MOCK_PORT" \
   npx vite-node scripts/test-zavod-e2e.mjs; then
  echo "  ✅ B o'tdi"
else
  echo "  ✗ B yiqildi"
  FAIL=1
fi

echo
if [ "$FAIL" = "0" ]; then
  echo "════════ HAMMASI O'TDI ════════"
else
  echo "════════ YIQILISHLAR BOR — /tmp/atelier-api.log va /tmp/mock-zavod.log ════════"
fi
exit "$FAIL"
