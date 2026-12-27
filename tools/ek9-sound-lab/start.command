#!/bin/zsh
set -e
cd "$(dirname "$0")/../.."
url='http://127.0.0.1:8769/tools/ek9-sound-lab/'
if curl -fsI "$url" >/dev/null 2>&1; then
  open "$url"
  exit 0
fi
python3 -m http.server 8769 --bind 127.0.0.1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..20}; do
  if curl -fsI "$url" >/dev/null 2>&1; then break; fi
  sleep .1
done
open "$url"
wait "$server"
