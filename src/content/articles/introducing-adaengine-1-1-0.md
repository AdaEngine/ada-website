---
title: "AdaEngine 1.1.0: Build, light, and animate 3D worlds"
slug: "introducing-adaengine-1-1-0"
description: "A first look at AdaEngine and Ada Studio 1.1.0, with SAGA rendering, dynamic lighting, terrain tools, Full Body IK, and an expanded command line."
date: "2026-12-13"
author: "SpectralDragon"
tags:
  - release
image: images/articles/adaengine-1-1-0/forest-terrain.jpg
published: true
featured: true
---

AdaEngine and Ada Studio 1.1.0 bring more of the 3D workflow into the editor. You can block out a level, sculpt the ground, build a material, and pose a character in the same project. Underneath, the engine moves to SAGA and adds dynamic global illumination that responds to changes at runtime.

**Release preview.** Version 1.1.0 is in preparation. The [download page](https://adaengine.org/download/) lists the builds that are currently available.

![A dirt path through a forest rendered by AdaEngine](images/articles/adaengine-1-1-0/forest-terrain.jpg "A forest terrain test scene rendered in AdaEngine.")

## Build levels directly in Ada Studio

Start with solid shapes and cut out openings with constructive solid geometry (CSG). The shapes stay editable, and Studio can generate collision for the result. Sculpt terrain around your level, then place decals on primitives and static or rigid meshes to add details like signs and road markings. Shader Graph lets you build reusable materials by connecting nodes and previewing the result.

[CSG tools](https://github.com/AdaEngine/Ada/pull/228) · [Terrain authoring](https://github.com/AdaEngine/Ada/pull/210) · [Decals](https://github.com/AdaEngine/Ada/pull/229) · [Shader Graph](https://github.com/AdaEngine/Ada/pull/198)

## Animate characters and sprites

Edit skeletal animation curves on a timeline and combine animation logic in a graph. Full Body IK lets you pose a character against several targets at once. For example, you can keep both feet planted while moving a hand toward a ledge. Ada Studio includes a starter humanoid rig, and the engine adds a 3D character controller, Box3D physics, and Recast navigation for gameplay.

![Ada Studio showing a humanoid rig, animation timeline, and Full Body IK inspector](images/articles/adaengine-1-1-0/studio-full-body-ik.jpg "Full Body IK controls and the animation timeline in a Windows development build of Ada Studio.")

For 2D projects, Studio can edit sprite clips, preview Spine skeletons, and adjust particle emitters and lifetime curves with a live preview. The engine supports atlas and Aseprite sprite animation, plus a pixel-perfect camera preset with integer scaling and full-resolution UI.

> **Faster sprite batching.** AdaEngine groups compatible sprites into ordered runs, reducing the CPU work needed to prepare each sprite while preserving draw order.
>
> Horde Survival averaged **60 FPS with all 60,000 enemies visible** in an eight-second overview run at 1280 × 720 using Chromium and WebGPU on an Apple silicon Mac. [Play Horde Survival](https://adaengine.org/demos/horde-survival/).

[Animation authoring](https://github.com/AdaEngine/Ada/pull/209) · [Full Body IK](https://github.com/AdaEngine/Ada/pull/246) · [3D character locomotion](https://github.com/AdaEngine/Ada/pull/226) · [Particle FX](https://github.com/AdaEngine/Ada/blob/2c8b930e/Documentation/ParticleFX.md)

## SAGA rendering and dynamic light

SAGA runs on Metal across supported Apple platforms, Vulkan on Windows, Linux, and Android, and WebGPU in the browser. Engine shaders now use WESL. The 3D renderer also gains procedural skies and volumetric clouds, with Neutral and Filmic presets for the camera.

![Four differently shaded spheres on a red plane in a SAGA test scene](images/articles/adaengine-1-1-0/saga-materials.jpg "A Shader Graph material test rendered through SAGA on Windows.")

Opt-in dynamic global illumination uses scene geometry and a surface cache to calculate diffuse bounce light without baking lighting or requiring ray-tracing hardware. Enclosed rooms receive less skylight, and bright or emissive surfaces can cast bounced light onto nearby objects. Dynamic GI has been verified on Windows Vulkan. It is also enabled on Linux Vulkan and macOS Metal, where hardware verification is pending. Web and mobile builds use ordinary lighting. Interactive path tracing is a separate opt-in mode, with hardware ray queries on supported desktop Vulkan devices.

[SAGA migration](https://github.com/AdaEngine/Ada/pull/214) · [Dynamic global illumination](https://github.com/AdaEngine/Ada/blob/2c8b930e/Sources/AdaEngine/AdaEngine.docc/Articles/3D/DynamicGlobalIllumination.md) · [Atmosphere and clouds](https://github.com/AdaEngine/Ada/pull/216) · [Interactive path tracing](https://github.com/AdaEngine/Ada/pull/234)

## A faster workflow from scene to Play

Common scene edits now update the native viewport in place. Drag across a numeric field to adjust a value, or click a reference count above an AdaScript or Swift declaration to jump to its uses. In the Agent chat, drop in a file or mark up a scene to show which part of the project you want to discuss. Desktop Studio can connect Ada AI to local MCP servers.

Save frequently adjusted values, such as a scene's light intensity, as project controls in the desktop Tweaks panel. Studio also adds Cloud-backed collaboration sessions. Invite read-only guests to see the scene and follow another participant's camera during a review.

AdaScript can handle UI events, define ECS systems and queries, and run functions marked with `@test`. Windows gains a standalone editor with native file drops and local project tools. The expanded `adastudio` CLI can manage projects and assets, validate changes, run tests, and deploy to Android, with commands varying by platform. Studio Web uses AdaWebPlayer for its viewport and Play, and Studio Mobile has an Android host for browsing, editing, and running AdaScript projects.

[Live scene edits](https://github.com/AdaEngine/Ada/pull/235) · [Tweaks](https://github.com/AdaEngine/Ada/pull/267) · [Collaboration sessions](https://github.com/AdaEngine/Ada/pull/271) · [AdaScript integration](https://github.com/AdaEngine/Ada/pull/244) · [Studio CLI guide](https://github.com/AdaEngine/Ada/blob/2c8b930e/Editor/Documentation/CLI.md)

## Upgrading an existing project

- **Custom shaders.** Port legacy Metal and GLSL shaders to WESL. [WESL shader guide](https://github.com/AdaEngine/Ada/blob/2c8b930e/Sources/AdaEngine/AdaEngine.docc/Articles/Developers/WESLShaders.md)
- **Reflection API.** Rename `EditorComponentReflection` and `EditorComponentReflectionRegistry` to `ComponentReflection` and `ComponentReflectionRegistry`. Related descriptor and field types now use `Reflected…` names. [Current reflection API](https://github.com/AdaEngine/Ada/blob/2c8b930e/Sources/AdaECS/Component/ComponentReflection.swift)
- **Source builds.** Use the toolchain pinned for your platform. Native Windows builds use Swift 6.3.1 and MSVC 14.44 or later. macOS, Linux, and WebAssembly builds use Swift 6.3.2. [Toolchain pins](https://github.com/AdaEngine/Ada/blob/2c8b930e/Tools/ada-toolchain.json)
- **Examples.** The technical demos are now standalone packages in [AdaExamples](https://github.com/AdaEngine/AdaExamples).

[AdaEngine changelog](https://github.com/AdaEngine/Ada/blob/2c8b930e/CHANGELOG.md) · [Ada Studio changelog](https://github.com/AdaEngine/Ada/blob/2c8b930e/Editor/CHANGELOG.md) · [Download Ada](https://adaengine.org/download/)
