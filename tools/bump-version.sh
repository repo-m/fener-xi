#!/bin/sh
# Cache busting for GitHub Pages: set the ?v= query on the local CSS/JS in index.html.
# Usage: sh tools/bump-version.sh [VERSION]   (default: today's date + HHMM, e.g. 202612051830)
# Run it before every push that changes style.css / app.js / xi.js / players.js.
V=${1:-$(date +%Y%m%d%H%M)}
F="$(dirname "$0")/../index.html"
sed -E "s/((style\.css|players\.js|xi\.js|app\.js)\?v=)[A-Za-z0-9._-]*/\1$V/g" "$F" > "$F.tmp" && mv "$F.tmp" "$F"
echo "index.html -> v=$V"
