#!/usr/bin/env bash
# Draw every mockup sheet as a PNG: tools/render.sh OUTDIR
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$(realpath -m "$1")
profile=$(mktemp -d)
trap 'rm -rf "$profile"' EXIT
uv run -q "$here/mockups.py" "$out" | while read -r name w h; do
  timeout 60 firefox --headless --no-remote --profile "$profile" --window-size="$w,$h" \
    --screenshot "$out/$name.png" "file://$out/$name.html" >/dev/null 2>&1 </dev/null
  echo "$out/$name.png"
done
