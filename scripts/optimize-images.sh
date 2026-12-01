#!/usr/bin/env bash
# Optimizes images from raw-assets/ into responsive AVIF and WebP variants in src/assets/img/.
# Requires macOS `sips`, `cwebp` (libwebp), and `avifenc` (libavif).

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RAW_DIR="$ROOT_DIR/raw-assets"
OUT_DIR="$ROOT_DIR/src/assets/img"
WIDTHS=(480 800 1280 1600)

for cmd in sips cwebp avifenc; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: required tool '$cmd' not found in PATH." >&2
    exit 1
  fi
done

if [ ! -d "$RAW_DIR" ]; then
  echo "No raw-assets/ directory found at $RAW_DIR" >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

mkdir -p "$OUT_DIR"

count=0
total_in=0
total_out=0

while IFS= read -r -d '' src_file; do
  rel_path="${src_file#"$RAW_DIR/"}"
  rel_dir="$(dirname "$rel_path")"
  file_name="$(basename "$src_file")"
  ext_lower="$(printf '%s' "${file_name##*.}" | tr '[:upper:]' '[:lower:]')"
  base_name="${file_name%.*}"
  # Strip WordPress -scaled suffix for cleaner output filenames
  clean_base="${base_name%-scaled}"

  target_subdir="$OUT_DIR"
  if [ "$rel_dir" != "." ]; then
    target_subdir="$OUT_DIR/$rel_dir"
  fi
  mkdir -p "$target_subdir"

  if [ "$ext_lower" = "svg" ]; then
    cp "$src_file" "$target_subdir/$file_name"
    count=$((count + 1))
    continue
  fi

  # Copy small icons/favicons as-is if placed under favicons/
  if [[ "$rel_path" == favicons/* ]] && [ "$ext_lower" = "png" ]; then
    cp "$src_file" "$target_subdir/$file_name"
    count=$((count + 1))
    continue
  fi

  if [[ "$ext_lower" != "jpg" && "$ext_lower" != "jpeg" && "$ext_lower" != "png" ]]; then
    continue
  fi

  in_bytes="$(stat -f%z "$src_file")"
  total_in=$((total_in + in_bytes))

  orig_width="$(sips -g pixelWidth "$src_file" | awk '/pixelWidth:/ {print $2}')"
  generated_any=0

  for w in "${WIDTHS[@]}"; do
    if [ "$orig_width" -lt "$w" ]; then
      continue
    fi
    generated_any=1
    tmp_resized="$TMP_DIR/${clean_base}-${w}.${ext_lower}"
    sips -Z "$w" "$src_file" --out "$tmp_resized" >/dev/null

    webp_out="$target_subdir/${clean_base}-${w}w.webp"
    avif_out="$target_subdir/${clean_base}-${w}w.avif"

    cwebp -q 82 -mt -quiet "$tmp_resized" -o "$webp_out"
    avifenc --min 20 --max 32 -s 6 --jobs all "$tmp_resized" "$avif_out" >/dev/null

    total_out=$((total_out + $(stat -f%z "$webp_out") + $(stat -f%z "$avif_out")))
  done

  # Fallback when source image is narrower than smallest target width
  if [ "$generated_any" -eq 0 ]; then
    webp_out="$target_subdir/${clean_base}-${orig_width}w.webp"
    avif_out="$target_subdir/${clean_base}-${orig_width}w.avif"
    cwebp -q 82 -mt -quiet "$src_file" -o "$webp_out"
    avifenc --min 20 --max 32 -s 6 --jobs all "$src_file" "$avif_out" >/dev/null
    total_out=$((total_out + $(stat -f%z "$webp_out") + $(stat -f%z "$avif_out")))
  fi

  count=$((count + 1))
done < <(find "$RAW_DIR" -type f -print0)

echo "Processed $count file(s) from raw-assets/ -> src/assets/img/"
if [ "$total_in" -gt 0 ]; then
  echo "Raster input: $((total_in / 1024)) KB -> total AVIF+WebP variants: $((total_out / 1024)) KB"
fi
