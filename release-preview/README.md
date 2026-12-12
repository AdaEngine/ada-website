# AdaEngine 1.1.0 release page draft

This is a local preview project. It is separate from the website build and deployment.

From this directory, install dependencies with `npm ci`. Start the page with
`npm run dev -- --host 127.0.0.1 --port 4326` and open
`http://127.0.0.1:4326/`. Run `npm run build` for the static build.

To edit the animations, open `src/studio.jsx` in Remotion Studio with
`npm run studio`. The site uses the same compositions through Remotion Player.
Animations play on demand. The terrain and animation tiles use stills from the
development builds. The Dynamic GI comparison uses two captures of the same
engine test scene, with GI off and on.

Feature summaries, source links, and tile ordering live in `src/content.js`.
