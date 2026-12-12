# AdaEngine 1.1.0 release page draft

This is a local preview project. It is separate from the website build and deployment.

From this directory, install dependencies with `npm ci`. Start the page with
`npm run dev -- --host 127.0.0.1 --port 4326` and open
`http://127.0.0.1:4326/`. Run `npm run build` for the static build.

To edit the animations, open `src/studio.jsx` in Remotion Studio with
`npm run studio`. The site uses the same compositions through Remotion Player.
Animations play on demand. The terrain and animation tiles include fresh
Windows Ada Studio captures from the installed development build at
`88f2b8f9`. The Dynamic GI comparison shows the same engine test scene with GI
off and on. The preview imports the public website's shared theme from
`../src/theme.css`.

Feature summaries, source links, and tile ordering live in `src/content.js`.

The **Read more** links use the static DocC preview in development and the
public documentation origin in a release build. Generate the AdaEngine catalog
with DocC's static hosting transform and `--hosting-base-path reference`, then
place the generated site's contents in `public/reference/` for local preview.
The source is `Sources/AdaEngine/AdaEngine.docc/Articles/Release110Guides.md` in
the engine checkout. The generated folder is ignored by Git.

The CSG and Tweaks tiles use cropped Windows Ada Studio captures from
`2c8b930e`. The Meshlets tile uses the Sponza meshlet debug map from the
engine's November 3 validation captures.
