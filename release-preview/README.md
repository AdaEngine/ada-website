# AdaEngine 1.1.0 release page draft

This project provides the AdaEngine 1.1.0 article and its AdaScript companion. The main website build assembles their public routes in `scripts/publish-release-page.mjs`.

From this directory, install dependencies with `npm ci`. Start the page with
`npm run dev -- --host 127.0.0.1 --port 4326` and open
`http://127.0.0.1:4326/`. Run `npm run build` for the static build.

The release hero loads `public/media/release-mascots.glb` in Three.js. The
animation in `src/release-hero-scene.js` uses the named transforms in the GLB.
To regenerate the meshes and poster, see the Blender command in
`art/release_mascots.py`.
The site pauses the loop when the hero leaves the viewport and respects the
visitor's reduced-motion preference.

To edit the animated tiles, open `src/studio.jsx` in Remotion Studio with
`npm run studio`. Those compositions play on demand through Remotion Player.
The terrain and animation tiles include fresh
Windows Ada Studio captures from the installed development build at
`88f2b8f9`. The Dynamic GI comparison shows the same engine test scene with GI
off and on. The preview imports the public website's shared theme from
`../src/theme.css`.

Feature summaries, source links, and tile ordering live in `src/content.js`.

The **Read more** links use the static DocC export at `/reference/`. Build the
engine catalog with DocC's static hosting transform and
`--hosting-base-path reference`, then place the generated site's contents in
`public/reference/` for local preview. The main website extracts the checked-in
`release-reference.tar.gz` into `dist/reference/`. Update the archive from
the same generated folder with
`tar -czf release-reference.tar.gz -C public/reference .`.

The feature guide source is
`Sources/AdaEngine/AdaEngine.docc/Articles/Release110Guides.md` in the engine
checkout.

The CSG and Tweaks tiles use cropped Windows Ada Studio captures from
`2c8b930e`. The Meshlets tile uses the Sponza meshlet debug map from the
engine's November 3 validation captures.
