#!/usr/bin/env bash
# Packs herald-door (no publish), installs the tarball into packages/door/examples the way an outside user would
# (npm i ./herald-door-<v>.tgz), then compiles the examples against it and imports it in Node.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
rm -rf "$root/.pack" "$root/packages/door/examples/node_modules"
pnpm --dir "$root" pack:door >/dev/null
tgz="$(ls "$root"/.pack/herald-door-*.tgz)"
cd "$root/packages/door/examples"
cp "$tgz" .
npm i --no-save --no-audit --no-fund "./$(basename "$tgz")" >/dev/null
rm -f "./$(basename "$tgz")"
test -f node_modules/herald-door/dist/index.d.ts
"$root/node_modules/.bin/tsc" -p .
node --input-type=module -e "const m = await import('herald-door'); for (const f of ['heraldDoor','remoteCheckEngine','MemoryFreeTierCounter']) if (typeof m[f] !== 'function') { console.error('missing export', f); process.exit(1) } console.log('herald-door tarball: installs, types compile, exports load')"
