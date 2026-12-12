#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! command -v cargo >/dev/null; then . "$HOME/.cargo/env"; fi
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-/tmp/starwake-target}"
mkdir -p bin ../public/space
cargo build --release --locked
cp "$CARGO_TARGET_DIR/release/starwake" bin/starwake.new
mv bin/starwake.new bin/starwake
rustc --edition=2021 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=s -C strip=symbols -C panic=abort src/offline.rs -o ../public/space/core.wasm
