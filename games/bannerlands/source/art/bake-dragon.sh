#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
g++ -O3 -std=c++17 source/art/dragon.cpp -l:libwebp.so.7 -o "$tmp/drake"
printf '%s\n' -2 -1 0 1 2 3 | xargs -P 5 -n 1 "$tmp/drake" "$tmp"
{
  printf 'export const dragonFrames=\n'
  cat "$tmp/dragon.cells"
  printf ';\nexport const dragonDetails=[\n'
  for i in 0 1 2 3; do cat "$tmp/dragon-detail-$i.cells"; printf ',\n'; done
  printf '];\n'
} > "$tmp/dragon-frames.js"
{
  printf 'export const flightFrames=\n'
  cat "$tmp/dragon-flight.cells"
  printf ';\n'
} > "$tmp/dragon-flight.js"
mv "$tmp/dragon-flight.js" .
mv "$tmp/dragon-flight.webp" assets/dragon/
mv "$tmp/dragon.webp" assets/directions/
mv "$tmp"/dragon-detail-*.webp "$tmp/dragon-icon.webp" assets/dragon/
mv "$tmp/dragon-frames.js" .
