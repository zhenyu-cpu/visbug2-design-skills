# Runtime asset provenance

`bundle.js` and `chunks/*.js` are generated from the upstream VisBug2 source, not hand-edited.

## Build

- Source: `node-projects/ProjectVisBug2`, commit `89ecd71`
- Commands: `npm ci --no-audit --no-fund`, `npm run bundle:prod`
- Toolchain: Node `v26.13.1`, npm `11.20.0`
- Output copied: `app/bundle.min.js` → `assets/bundle.js`; `app/chunks/*.js` → `assets/chunks/`

## Integrity

| File | SHA-256 |
|---|---|
| `bundle.js` | `fbaf49d136e3c817269c67c13ea9e8c8f3bb7f00195633bdf718bf89fbce563f` |
| `chunks/layout.js` | `b236c20050c3a7c72f7047998f6345934b2b89e8fb8c4ea9f35a536929064d18` |
| `chunks/layout2vector-acad.js` | `27aaf592e12b2afeb02e10b873944c6a5ffd46bd7b8d55eb266b0de4a8f9ae2` |
| `chunks/layout2vector-dxf.js` | `def3cfa3d85c5d8a88a65a89f5ab50d6f3d76abdee9c3f110713c50c12264f89` |
| `chunks/layout2vector.js` | `917554d7c7ef01c81e3222ccfd3dd8ad5cc561f1a0c092fec8d67aa3630372ff` |
| `chunks/main.esm.js` | `0cc4a14c9b11633120081a448336612499b3b33a38e3e759e6f8d5f12fd0dedc` |

Production build removes the dev sourcemap and reduces `bundle.js` from 2,872,034 bytes to 458,471 bytes.
