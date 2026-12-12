import {
  ACESFilmicToneMapping, AdditiveBlending, CanvasTexture, DirectionalLight, HemisphereLight,
  OrthographicCamera, PCFShadowMap, PMREMGenerator, Scene, Sprite, SpriteMaterial, SRGBColorSpace,
  Vector2, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { mediaPath } from './site-paths.js';

const assetURL = mediaPath('release-mascots.glb');

const cycleDuration = 8.5;
const cameraWidth = 7.4;

function makeStarGlow() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const mid = size / 2;
  const gradient = context.createRadialGradient(mid, mid, 0, mid, mid, mid);
  gradient.addColorStop(0, 'rgba(255, 246, 198, .92)');
  gradient.addColorStop(.26, 'rgba(255, 216, 112, .67)');
  gradient.addColorStop(.58, 'rgba(255, 172, 49, .19)');
  gradient.addColorStop(1, 'rgba(255, 145, 35, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const glow = new Sprite(new SpriteMaterial({
    map: texture, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  }));
  glow.position.z = -.16;
  glow.scale.setScalar(1.76);
  return glow;
}

function animateWorkshop(model) {
  function resolve(name) {
    const node = model.getObjectByName(name);
    if (!node) throw new Error('Missing mascot node: ' + name);
    return { node, y: node.position.y, rx: node.rotation.x, ry: node.rotation.y,
      rz: node.rotation.z, scaleY: node.scale.y };
  }

  const guideHead = resolve('GuideHead');
  const builderHead = resolve('BuilderHead');
  const guideArm = resolve('GuideArm');
  const builderArm = resolve('BuilderArm');
  const guideEyes = resolve('GuideEyes');
  const builderEyes = resolve('BuilderEyes');
  const core = resolve('Core');
  const block = resolve('Block');
  const starGlow = makeStarGlow();
  if (starGlow) core.node.add(starGlow);

  function blink(eyes, time, center) {
    const amount = Math.max(0, 1 - Math.abs(time - center) / .12);
    eyes.node.scale.y = eyes.scaleY * (1 - .87 * amount);
  }

  return function pose(elapsed) {
    const time = elapsed % cycleDuration;
    const phase = 2 * Math.PI * time / cycleDuration;
    const settle = (1 - Math.cos(phase)) / 2;
    model.position.y = .075 * Math.sin(phase);
    model.rotation.y = .10 * Math.sin(phase);
    guideHead.node.rotation.y = guideHead.ry - .13 * settle;
    builderHead.node.rotation.y = builderHead.ry + .13 * settle;
    guideArm.node.rotation.z = guideArm.rz - .13 * settle;
    builderArm.node.rotation.z = builderArm.rz + .035 * settle;
    core.node.position.y = core.y + .19 * settle;
    block.node.position.y = block.y + .02 * settle;
    core.node.rotation.y = core.ry + .55 * Math.sin(phase);
    core.node.rotation.x = core.rx + .16 * Math.sin(phase);
    if (starGlow) starGlow.material.opacity = .76 + .16 * settle;
    blink(guideEyes, time, 2.2);
    blink(builderEyes, time, 4.9);
  };
}

function disposeModel(model) {
  const materials = new Set();
  model.traverse(object => {
    if (!object.isSprite) object.geometry?.dispose();
    if (object.material) {
      for (const material of [].concat(object.material)) materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) value.dispose();
    }
    material.dispose();
  }
}

export function mountReleaseScene(canvas, { onReady, onUnavailable }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    onUnavailable();
    return { pause() {}, play() {}, dispose() {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 40);
  const pointer = new Vector2();
  const cameraOffset = new Vector2();

  function aimCamera() {
    camera.position.set(cameraOffset.x * 1.05, 5.25 + cameraOffset.y * .70, 12);
    camera.lookAt(cameraOffset.x * .12, 1.2 + cameraOffset.y * .06, 0);
  }

  aimCamera();

  const key = new DirectionalLight('#ffd4ad', 3.25);
  key.position.set(-3.8, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: .5, far: 20 });
  key.shadow.normalBias = .032;
  key.shadow.bias = -.00025;
  key.shadow.radius = 3;

  const rim = new DirectionalLight('#dfbfec', 1.55);
  rim.position.set(4, 3, -4);
  const fill = new DirectionalLight('#ffe8ce', .65);
  fill.position.set(5, 1, 5);
  scene.add(key, rim, fill, new HemisphereLight('#fff0dd', '#74627d', 1.1));

  let reflections;
  let model;
  let pose;
  let elapsed = 0;
  let active = false;
  let disposed = false;
  let request = 0;
  let previousTime;

  function prepareReflections() {
    reflections?.dispose();
    const room = new RoomEnvironment();
    const generator = new PMREMGenerator(renderer);
    try {
      reflections = generator.fromScene(room, .04, .1, 100, { size: 128 });
      scene.environment = reflections.texture;
      scene.environmentIntensity = .31;
    } catch {
      scene.environment = null;
    } finally {
      generator.dispose();
      room.dispose();
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (!active || disposed) return;
    const delta = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, .12);
    elapsed += delta;
    pose(elapsed);
    cameraOffset.lerp(pointer, 1 - Math.exp(-8 * delta));
    aimCamera();
    previousTime = now;
    render();
    request = requestAnimationFrame(tick);
  }

  function pause() {
    active = false;
    previousTime = undefined;
    cancelAnimationFrame(request);
    resetPointer();
    if (cameraOffset.lengthSq()) {
      cameraOffset.set(0, 0);
      aimCamera();
      if (model && !disposed && !renderer.getContext().isContextLost()) render();
    }
  }

  function play() {
    if (active || disposed) return;
    active = true;
    if (model) request = requestAnimationFrame(tick);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const halfWidth = cameraWidth / 2;
    const halfHeight = halfWidth * height / width;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    if (model) render();
  }

  function fail() {
    if (disposed) return;
    pause();
    onUnavailable();
  }

  function handleContextLost(event) {
    event.preventDefault();
    fail();
  }

  function handleContextRestored() {
    if (disposed || !model) return;
    prepareReflections();
    resize();
    onReady();
  }

  function trackPointer(event) {
    if (!active || event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
  }

  function resetPointer() {
    pointer.set(0, 0);
  }

  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerleave', resetPointer);
  canvas.addEventListener('pointercancel', resetPointer);
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  new GLTFLoader().load(assetURL, gltf => {
    if (disposed) {
      disposeModel(gltf.scene);
      return;
    }
    try {
      pose = animateWorkshop(gltf.scene);
    } catch {
      disposeModel(gltf.scene);
      fail();
      return;
    }
    model = gltf.scene;
    model.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    scene.add(model);
    prepareReflections();
    pose(0);
    resize();
    onReady();
    if (active) request = requestAnimationFrame(tick);
  }, undefined, fail);

  function dispose() {
    disposed = true;
    pause();
    resizeObserver.disconnect();
    canvas.removeEventListener('pointermove', trackPointer);
    canvas.removeEventListener('pointerleave', resetPointer);
    canvas.removeEventListener('pointercancel', resetPointer);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    if (model) disposeModel(model);
    reflections?.dispose();
    key.shadow.dispose();
    renderer.dispose();
  }

  return { pause, play, dispose };
}
