const engine = 'https://github.com/AdaEngine/Ada';
const source = engine + '/blob/2c8b930e/';
const docsBase = import.meta.env.DEV ? '/reference' : 'https://docs.adaengine.org';
const guide = section => docsBase + '/documentation/adaengine/release110guides/#' + section;

export const highlights = [
  { id: 'terrain', title: 'Terrain authoring', span: 7, motion: 'terrain', image: 'terrain', secondImage: 'studio-terrain', alt: 'A forest path in an AdaEngine test scene and the terrain generator in Ada Studio', text: 'Sculpt terrain directly in Ada Studio. Shape the ground, paint material layers, and add collision for your game.', link: guide('Terrain-authoring'), capture: true },
  { id: 'light', title: 'Dynamic global illumination', span: 5, motion: 'light', image: 'gi-on', alt: 'The same room with dynamic global illumination disabled and enabled', text: 'Light bounces off surfaces and responds as the scene changes. This Lumen-style approach runs without baking and has been verified on Windows with Vulkan.', link: guide('Dynamic-global-illumination') },
  { id: 'playground', title: 'Ada Playground', span: 7, image: 'playground', alt: 'A 3D project open in Ada Playground', text: 'Create 2D and 3D projects, open a repository, and run your game in the browser. The viewport and Play use AdaWebPlayer on WebGPU.', link: guide('Ada-Playground') },
  { id: 'animation', title: 'Animation authoring', span: 5, motion: 'animation', image: 'studio-animation', secondImage: 'studio-keys', alt: 'The rig graph and a Full Body IK key pose in Ada Studio', text: 'Keyframe skeletal animation on a timeline, build animation graphs, and pose characters with several Full Body IK targets at once. Start with the included humanoid rig.', link: guide('Animation-authoring'), capture: true },
];

export const groups = [
  {
    id: 'rendering', title: 'Rendering and 3D', items: [
      { title: 'SAGA', span: 6, label: 'METAL / VULKAN / WEBGPU', text: 'AdaEngine now renders through SAGA. It uses Metal on Apple platforms, Vulkan on Windows, Linux, and Android, and WebGPU in the browser. Engine shaders now use WESL.', link: guide('SAGA') },
      { title: '3D rendering', span: 6, image: 'valley', alt: 'A forested valley rendered by AdaEngine', text: 'Physically based materials, contact shadows, hybrid reflections, procedural skies, and volumetric clouds give scenes more depth. Supported desktop GPUs can also run interactive path tracing.', link: guide('3D-rendering') },
      { id: 'meshlets', image: 'meshlets', alt: 'The Sponza gallery shaded by meshlet cluster ID', imageLink: true, title: 'Meshlets', text: 'The renderer breaks geometry into small clusters so the GPU can discard invisible clusters before drawing them.', link: guide('Meshlets') },
      { title: 'LUTs and color curves', text: 'Grade a scene with a texture LUT or adjust the Master RGB, red, green, and blue curves. Set the correction strength in the Environment 3D inspector.', link: guide('LUTs-and-color-curves') },
      { title: 'Faster editing and Play', text: 'Common scene edits update the viewport in place. The update also reduces WebGPU frame overhead and improves sprite preparation, ECS storage, and Studio responsiveness.', link: guide('Faster-editing-and-Play') },
      { title: 'Shader Graph', span: 6, image: 'materials', alt: 'Four Shader Graph test materials rendered through SAGA Vulkan', text: 'Connect nodes to build reusable materials and preview the result in Studio.', link: guide('Shader-Graph') },
      { title: 'Shader IR and its graph', span: 6, diagram: true, text: 'SAGA validates a shared shader intermediate representation. Export that IR as Graphviz DOT to inspect entry points, dependencies, and control flow.', link: guide('Shader-IR-and-its-graph') },
    ],
  },
  {
    id: 'studio', title: 'Ada Studio tools', items: [
      { id: 'csg', image: 'csg', alt: 'A doorway cut from a wall using Difference in Ada Studio', imageLink: true, title: 'Boolean blocks (CSG)', label: 'UNION / DIFFERENCE', text: 'Combine solids and cut openings for level blockouts. Edit the original shapes at any time and generate collision for the result.', link: guide('Boolean-blocks') },
      { id: 'tweaks', image: 'tweaks', alt: 'The Tweaks panel with a sun intensity slider and a shadow toggle', imageLink: true, title: 'Tweaks', text: 'Keep frequently adjusted values in a project panel. Add controls for light intensity, other component fields, or exported AdaScript properties.', link: guide('Tweaks') },
      { title: 'Movie Maker', label: 'PNG + WAV', text: 'Record authored game cameras at a fixed timestep. Set the frame rate, resolution, and duration to capture a PNG sequence with optional WAV audio.', link: guide('Movie-Maker') },
      { title: 'Agent mode', span: 6, image: 'agent', alt: 'Agent chat beside a 3D scene in the browser editor', text: 'Drop files into the conversation and annotate the scene to give Ada AI context. Desktop Studio also supports local MCP servers.', link: guide('Agent-mode') },
      { title: 'Collaboration sessions', span: 6, image: 'collaboration', alt: 'Participants in an Ada Studio collaboration session', text: 'Invite guests to review a scene in desktop Studio or Playground. Guests can see the project and follow another participant’s camera during the session.', link: guide('Collaboration-sessions') },
    ],
  },
  {
    id: 'ecosystem', title: 'Platforms and services', items: [
      { title: 'Fab and Kimodo', text: 'Browse Fab and import supported 3D assets through the Fab plugin. Generate character motion with the optional Kimodo extension on supported Windows systems with WSL 2 and NVIDIA CUDA.', link: guide('Fab-and-Kimodo'), secondary: { label: 'Kimodo setup', url: guide('Kimodo-setup') } },
      { title: 'Ada Asset Store', text: 'Open the Asset Store from Studio’s Project menu to browse and download assets for your project.', link: guide('Ada-Asset-Store') },
      { title: 'Ada Cloud', text: 'Publish playable builds, share them with a link, and use your Cloud account for projects and collaboration sessions.', link: guide('Ada-Cloud') },
      { title: 'AdaScript', span: 6, label: '@system   @query   @test', text: 'Write modules, ECS systems, and queries in AdaScript. Connect UI events to script handlers and run tests in Studio or from the command line.', link: guide('AdaScript') },
      { title: 'Android', span: 6, text: 'Browse, edit, and run AdaScript projects in Studio Mobile for Android. Desktop Studio can export Android builds with a configured SDK.', link: guide('Android') },
      { title: 'Windows and Linux', span: 6, text: 'Windows gains a standalone Studio build with native file drops. On Linux, AdaEngine and Studio Standalone use X11 or XWayland with SAGA Vulkan.', link: guide('Windows-and-Linux'), secondary: { label: 'Windows build guide', url: guide('Windows-source-builds') } },
      { title: 'Also in 1.1.0', span: 6, text: 'Build 3D gameplay with Box3D and Recast navigation. Add decals, preview Spine 2D skeletons, animate Aseprite sprites, edit Particle FX, and render with a pixel-perfect camera.', link: guide('Also-in-11') },
    ],
  },
];

export const releaseLinks = [
  { label: 'Engine changelog', url: source + 'CHANGELOG.md' },
  { label: 'Studio changelog', url: source + 'Editor/CHANGELOG.md' },
  { label: 'WESL migration guide', url: docsBase + '/documentation/adaengine/weslshaders/' },
];
