#!/bin/sh
# Local dev loop: serve docs/ and rebuild with soupault whenever a source file changes.
# Usage: ./dev.sh   (then open http://localhost:8000 and refresh after edits; Ctrl-C to quit)

script_dir=$(dirname "$0")
[ -d "$script_dir" ] || exit 1
cd "$script_dir" || exit 1
[ -d _opam/bin ] && PATH="$PWD/_opam/bin:$PATH"

soupault
python3 -m http.server 8000 --directory docs &
trap 'kill $(jobs -p) 2>/dev/null' EXIT INT TERM

newest() {
  find site templates plugins helpers soupault.toml -type f -exec stat -f %m {} + | sort -n | tail -1
}

last=$(newest)
while sleep 1; do
  now=$(newest)
  if [ "$now" != "$last" ]; then
    last=$now
    echo "--- change detected, rebuilding ---"
    soupault
  fi
done
