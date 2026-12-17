#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:${PORT:-4177}/"
if curl -fsS --max-time 2 "${url}health" 2>/dev/null | grep -q '"studio":true'; then
  open "$url"
  exit 0
fi
if [[ ! -d node_modules/firebase-admin ]]; then npm ci --no-fund --no-audit; fi
( for attempt in {1..40}; do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then open "$url"; exit; fi
    sleep 0.25
  done ) &
exec node tools/studio.js
