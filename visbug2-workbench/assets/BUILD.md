# Runtime asset provenance

`bundle.js` and `chunks/*.js` are generated from the upstream VisBug2 source, not hand-edited.

## Build

- Source: `node-projects/ProjectVisBug2`, commit `89ecd71`
- Commands: `npm ci --no-audit --no-fund`, `npm run bundle:prod`
- Toolchain: Node `v26.13.1`, npm `11.20.0`
- Output copied: `app/bundle.min.js` → `assets/bundle.js`; `app/chunks/*.js` → `assets/chunks/`
- Post-processing: invisible Unicode controls in third-party entity tables were rewritten to equivalent `\uXXXX` escapes so runtime string values are unchanged; hashes below are post-processing hashes.

## Integrity

| File | SHA-256 |
|---|---|
| `bundle.js` | `fbaf49d136e3c817269c67c13ea9e8c8f3bb7f00195633bdf718bf89fbce563f` |
| `chunks/layout.js` | `c49d59e50971fbd4e5f59521573ddf496915a18b90ece5cf6ce66f992a074fdb` |
| `chunks/layout2vector-acad.js` | `27aaf592e12b2afeb02e10b873944c6a5ffd46bd7b8d55eb266b0de4a8f9ae2` |
| `chunks/layout2vector-dxf.js` | `def3cfa3d85c5d8a88a65a89f5ab50d6f3d76abdee9c3f110713c50c12264f89` |
| `chunks/layout2vector.js` | `917554d7c7ef01c81e3222ccfd3dd8ad5cc561f1a0c092fec8d67aa3630372ff` |
| `chunks/main.esm.js` | `9e40516bea85df0e7a3f5ea61a8e3e19928bfe88afb4f37d1fcb20caebcb5ad5` |

Production build removes the dev sourcemap and reduces `bundle.js` from 2,872,034 bytes to 458,471 bytes.
