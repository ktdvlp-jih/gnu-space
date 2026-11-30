#!/usr/bin/env bash
# GNU-SPACE 로컬 스모크 (P0~P5 API 계층)
set -euo pipefail

API="${API_BASE:-http://127.0.0.1:8080}"
AI="${AI_BASE:-http://127.0.0.1:8003}"
fail=0

check() {
  local name="$1" url="$2" expect="${3:-200}"
  local code
  code=$(curl -s -o /tmp/gnu-smoke-body.json -w '%{http_code}' "$url" || echo 000)
  if [[ "$code" == "$expect" ]]; then
    echo "OK  $name ($code)"
  else
    echo "FAIL $name (got $code, want $expect) — $url"
    head -c 200 /tmp/gnu-smoke-body.json 2>/dev/null; echo
    fail=1
  fi
}

echo "=== Backend $API ==="
check health "$API/actuator/health"
check buildings "$API/api/v1/buildings"
check search30 "$API/api/v1/buildings/search?q=30"
code=$(curl -s -o /tmp/gnu-smoke-body.json -w '%{http_code}' -G "$API/api/v1/buildings/search" --data-urlencode "q=도서관")
[[ "$code" == "200" ]] && echo "OK  search_도서관 ($code)" || { echo "FAIL search_도서관 ($code)"; fail=1; }
check nearby "$API/api/v1/buildings/nearby?lat=35.1545&lon=128.0985&radius=300"
# first building floors
bid=$(python3 -c "import json; print(json.load(open('/tmp/gnu-smoke-body.json'))[0]['id'])" 2>/dev/null || echo 1)
# nearby overwrote body — refetch buildings for id
bid=$(curl -s "$API/api/v1/buildings" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['id'])")
check building_id "$API/api/v1/buildings/$bid"
check floors "$API/api/v1/buildings/$bid/floors"
check swagger "$API/swagger-ui/index.html"

echo "=== 로그인 (AI 호출에 필요) ==="
USER_NAME="${SMOKE_USER:-mobile}"
USER_PASS="${SMOKE_PASS:-mobile123}"   # 개발 기본 계정. 운영 해시를 쓰는 환경에서는 SMOKE_USER/SMOKE_PASS 로 지정
login_code=$(curl -s -o /tmp/gnu-login.json -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$USER_NAME\",\"password\":\"$USER_PASS\"}" \
  "$API/api/v1/auth/login")
TOKEN=""
if [[ "$login_code" == "200" ]]; then
  TOKEN=$(python3 -c "import json; print(json.load(open('/tmp/gnu-login.json'))['accessToken'])")
  echo "OK  login ($login_code)"
else
  echo "FAIL login ($login_code)"
  fail=1
fi
noauth=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"question":"x"}' "$API/api/v1/ai/search/rag")
[[ "$noauth" == "401" ]] && echo "OK  ai_requires_login (401)" || { echo "FAIL ai_requires_login (got $noauth, want 401)"; fail=1; }

echo "=== AI (모바일 경로: NestJS $API/api/v1/ai/*) — FastAPI $AI 는 내부 서비스 ==="
check ai_health "$AI/health"
rag_code=$(curl -s -o /tmp/gnu-rag.json -w '%{http_code}' \
  -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" \
  -d '{"question":"도서관 어디야?"}' \
  "$API/api/v1/ai/search/rag")
if [[ "$rag_code" == "200" ]]; then
  echo "OK  rag ($rag_code) — $(python3 -c "import json; d=json.load(open('/tmp/gnu-rag.json')); print(d.get('answer','')[:80])")"
else
  echo "FAIL rag ($rag_code)"
  fail=1
fi
vis_code=$(curl -s -o /tmp/gnu-vis.json -w '%{http_code}' \
  -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" \
  -d '{"image_base64":"dGVzdA=="}' \
  "$API/api/v1/ai/vision/building")
if [[ "$vis_code" == "200" ]]; then
  echo "OK  vision ($vis_code)"
else
  echo "FAIL vision ($vis_code)"
  fail=1
fi


echo "=== 요약 ==="
if [[ "$fail" -eq 0 ]]; then
  echo "전체 통과"
  exit 0
else
  echo "일부 실패 — Backend/AI 기동 여부 확인"
  exit 1
fi
