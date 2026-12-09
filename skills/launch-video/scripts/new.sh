#!/usr/bin/env bash
# Creates a launch-video working directory: story.html, kit.js, and drive.mjs wired to this
# skill's scripts. Usage: new.sh <dir> [logo.png|logo.svg]
set -euo pipefail
dir=${1:?usage: new.sh <dir> [logo]}
logo=${2:-}
skill=$(cd "$(dirname "$0")/.." && pwd)
if [ -e "$dir/story.html" ]; then echo "$dir/story.html already exists" >&2; exit 1; fi
mkdir -p "$dir"
cp "$skill/template/story.html" "$skill/assets/kit.js" "$dir/"
sed "s|__SKILL__|$skill|g" "$skill/template/drive.mjs" > "$dir/drive.mjs"
if [ -n "$logo" ]; then
  ext=${logo##*.}
  cp "$logo" "$dir/logo.$ext"
  sed -i.bak "s|src=\"logo.png\"|src=\"logo.$ext\"|" "$dir/story.html" && rm "$dir/story.html.bak"
fi
echo "$dir is ready: edit $dir/drive.mjs, then $dir/story.html"
