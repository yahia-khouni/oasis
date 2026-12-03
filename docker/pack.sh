#!/bin/sh
# Gzip every file of the built site (zopfli when available: smaller, still plain gzip)
# and write assets.S, which embeds them in the server binary with .incbin.
# Usage: pack.sh <dist dir> <out dir>
set -eu
DIST=$1; OUT=$2
mkdir -p "$OUT/gz"
cd "$DIST"
i=0
{
  echo '.section .rodata'
  find . -type f | sed 's#^\./##' | sort > "$OUT/files.txt"
  while IFS= read -r f; do
    g="$OUT/gz/$i.gz"
    if command -v zopfli >/dev/null 2>&1; then zopfli --i100 -c "$f" > "$g"; else gzip -9 -n -c "$f" > "$g"; fi
    case "$f" in
      *.html) t='text/html; charset=utf-8' ;; *.js|*.mjs) t='text/javascript; charset=utf-8' ;; *.css) t='text/css; charset=utf-8' ;;
      *.json) t='application/json' ;; *.webmanifest) t='application/manifest+json' ;; *.svg) t='image/svg+xml' ;;
      *.webp) t='image/webp' ;; *.png) t='image/png' ;; *.ico) t='image/x-icon' ;; *.txt|*.md) t='text/plain; charset=utf-8' ;;
      *.woff2) t='font/woff2' ;; *.wasm) t='application/wasm' ;; *) t='application/octet-stream' ;;
    esac
    echo "p$i: .asciz \"/$f\""
    echo "t$i: .asciz \"$t\""
    echo "d$i: .incbin \"$g\""
    echo "e$i:"
    i=$((i + 1))
  done < "$OUT/files.txt"
  echo '.balign 8'
  echo '.globl assets'
  echo 'assets:'
  j=0; while [ $j -lt $i ]; do echo "  .quad p$j, d$j, e$j - d$j, t$j"; j=$((j + 1)); done
  echo '.globl n_assets'
  echo "n_assets: .quad $i"
} > "$OUT/assets.S"
echo "packed $i files: $(cat "$OUT"/gz/*.gz | wc -c) bytes gzip'd"
