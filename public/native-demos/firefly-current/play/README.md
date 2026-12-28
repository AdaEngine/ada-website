# Firefly Current and Orbital Foundry

Both demos use the same Swift WebAssembly export. The player runs Firefly Current with `?scene=fireflies` and Orbital Foundry with `?scene=foundry`.

The export is the candidate build from the [Orbital Foundry comparison](https://github.com/AdaEngine/Ada/blob/f7600346b6d317a4f1851d3438c101977d0535c6/specs/077-wasm-frame-performance/results.md#orbital-foundry-follow-up--2026-12-28). The uncompressed module has SHA-256 `cb74297b89ed1246f0e24bb25b8d77091e14b1876a4385df337b0b82aa663a78`. It is stored as gzip and decompressed by the page. The demo UI accepts the site's language. See the [Swift WASM guide](https://github.com/AdaEngine/Ada/blob/f7600346b6d317a4f1851d3438c101977d0535c6/Sources/AdaEngine/AdaEngine.docc/Articles/Guides/WASMFramePerformance.md) for export and replay commands.

The page loads `player.mjs`, which bundles the loader's startup modules and leaves the WebGPU and window backends as separate imports. Run this from the player directory with esbuild available:

```sh
esbuild main.js --bundle --format=esm --platform=browser --external:./saga-webgpu.mjs --external:./mado-runtime.js --legal-comments=inline --outfile=player.mjs
```
