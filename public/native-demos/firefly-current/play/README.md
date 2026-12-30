# Firefly Current and Orbital Foundry

Both demos use the same Swift WebAssembly export. The player runs Firefly Current with `?scene=fireflies` and Orbital Foundry with `?scene=foundry`.

The site uses the `release/1.2.0` export from [Ada 6cc1dc8f](https://github.com/AdaEngine/Ada/commit/6cc1dc8f5df6469cefb9179b1d397d97572d135f). The uncompressed module has SHA-256 `491012361a859c05ac8244d5a3490fdb2eaf3a75da1adcaa4e185939ce3177bb`. It is stored as gzip and decompressed by the page. The demo UI accepts the site's language. See the [Swift WASM guide](https://github.com/AdaEngine/Ada/blob/6cc1dc8f5df6469cefb9179b1d397d97572d135f/Sources/AdaEngine/AdaEngine.docc/Articles/Guides/WASMFramePerformance.md) for export and replay commands.

Before exporting this release, run `export ADAENGINE_GRAVITY_PACKAGE_PATH="$PWD/Sources/gravity-lang"` from the Ada checkout. The WASI build uses the vendored Gravity package and its GNU C99 settings. Keep `Assets/Audio/ProjectMixer.adamix` in the hosted bundle. The benchmarks use AdaEngine's default Master bus.

The page loads `player.mjs`, which bundles the loader's startup modules and leaves the WebGPU and window backends as separate imports. Run this from the player directory with esbuild available:

```sh
esbuild main.js --bundle --format=esm --platform=browser --external:./saga-webgpu.mjs --external:./mado-runtime.js --legal-comments=inline --outfile=player.mjs
```
