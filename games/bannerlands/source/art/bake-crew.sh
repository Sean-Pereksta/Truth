#!/usr/bin/env bash
# Compact auxiliary poses shared by the baggage train and siege teams.
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
g++ -O3 -std=c++17 source/art/crew.cpp -l:libwebp.so.7 -o "$tmp/paint"
"$tmp/paint" "$tmp/train-crew.webp"
mkdir -p assets/portraits
mv "$tmp/train-crew.webp" assets/portraits/
