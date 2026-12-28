import * as T from 'three'
import { group } from './craft.js'
import { robot } from './robot.js'
import { landscape } from './winter.js'
import { backdrop, lightScene, flurry, dome } from './optics.js'

const canvas = document.querySelector('canvas')
const status = document.querySelector('[role=status]')
const pause = document.querySelector('#pause')
const vr = document.querySelector('#vr')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const stage = document.querySelector('main')
const poster = document.querySelector('img')
const controls = document.querySelector('nav')
const cover = new URLSearchParams(location.search).has('cover') && parent !== window
document.body.classList.toggle('cover', cover)

function fallback(message) {
  controls.hidden = true
  canvas.hidden = true
  poster.hidden = false
  status.hidden = false
  status.textContent = message
}

function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene()
  const finish = new T.Scene()
  const root = group(scene)
  const camera = new T.PerspectiveCamera(29, 1, 0.04, 98)
  const target = new T.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: T.SRGBColorSpace })
  finish.background = target.texture
  lightScene(scene, root)
  backdrop(root)
  const snow = flurry(root)
  const { topper, lights } = landscape(root)
  robot(root)
  const glass = dome(finish, target.texture)
  let width = 0,
    height = 0,
    dist = 13,
    elapsed = 0,
    last = 0,
    dirty = true,
    lost = false
  let paused = motion.matches,
    visible = true
  let xr = null
  const aim = new T.Vector2(),
    angle = new T.Vector2()
  function resize() {
    if (xr) return
    width = stage.clientWidth
    height = stage.clientHeight
    if (!width || !height) return
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(2350000 / (width * height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    const size = renderer.getDrawingBufferSize(glass.material.uniforms.size.value)
    target.setSize(size.x, size.y)
    snow.pixelHeight.value = size.y
    camera.aspect = width / height
    const shift = cover && width > 760 ? Math.min(width * 0.213, 253) : 0
    const frameWidth = width - 2 * shift
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.282 / Math.min(1, (frameWidth / height) * 1.022)))
    camera.setViewOffset(width, height, -shift, 0, width, height)
    camera.updateProjectionMatrix()
    dirty = true
  }
  new ResizeObserver(resize).observe(stage)
  resize()

  function render(now) {
    if (lost || (!xr && (!visible || document.hidden || !width || !height || (paused && !dirty)))) {
      last = 0
      return
    }
    const dt = last ? Math.min(0.06, (now - last) / 1000) : 0
    last = now
    if (!paused) elapsed += dt
    if (!xr) {
      if (!paused) angle.lerp(aim, 1 - Math.exp(-dt * 5.8))
      const yaw = angle.x * 0.341
      const pitch = 0.172 - angle.y * 0.102
      camera.position.set(
        dist * Math.cos(pitch) * Math.sin(yaw),
        1.85 + dist * Math.sin(pitch),
        dist * Math.cos(pitch) * Math.cos(yaw),
      )
      camera.lookAt(0, 1.85, 0)
    }
    topper.rotation.y = 0.27 * Math.sin(elapsed * 1.35)
    for (let i = 0; i < lights.length; i++)
      lights[i].material.opacity = 0.69 + 0.26 * Math.sin(elapsed * 2 + i * 1.61)
    snow.time.value = elapsed
    if (xr) {
      renderer.render(scene, camera)
    } else {
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(finish, camera)
    }
    dirty = false
  }

  function updatePause(value) {
    paused = value
    pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation')
    pause.title = pause.getAttribute('aria-label')
    pause.dataset.paused = String(paused)
    dirty = true
  }
  updatePause(paused)
  pause.onclick = () => updatePause(!paused)
  motion.addEventListener('change', () => updatePause(motion.matches))
  stage.addEventListener('pointermove', (e) => {
    if (paused || xr) return
    const rect = stage.getBoundingClientRect()
    aim.set((2 * (e.clientX - rect.left)) / rect.width - 1, (2 * (e.clientY - rect.top)) / rect.height - 1)
  })
  const center = () => aim.set(0, 0)
  stage.addEventListener('pointerleave', center)
  stage.addEventListener('pointercancel', center)
  canvas.addEventListener('keydown', (e) => {
    const keys = { ArrowUp: [0, -0.35], ArrowDown: [0, 0.35], ArrowRight: [0.35, 0], ArrowLeft: [-0.35, 0] }
    if (e.key === 'Home') center()
    else if (Object.hasOwn(keys, e.key)) {
      const [x, y] = keys[e.key]
      aim.set(aim.x + x, aim.y + y).clampScalar(-1, 1)
    } else return
    if (paused) angle.copy(aim)
    dirty = true
    e.preventDefault()
  })
  canvas.addEventListener('blur', center)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    dirty = true
  }).observe(stage)
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    lost = true
    fallback('Restoring the 3D view…')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.needsUpdate = true
    lost = false
    dirty = true
    canvas.hidden = controls.hidden = false
    poster.hidden = status.hidden = true
    resize()
  })
  function returnToScreen() {
    xr = null
    renderer.xr.enabled = false
    root.scale.setScalar(1)
    root.position.set(0, 0, 0)
    finish.add(glass)
    glass.material.uniforms.immersive.value = false
    renderer.shadowMap.needsUpdate = true
    vr.disabled = false
    resize()
  }
  async function enterVR() {
    vr.disabled = true
    try {
      const session = await navigator.xr.requestSession('immersive-vr')
      session.addEventListener('end', returnToScreen, { once: true })
      xr = session
      renderer.xr.enabled = true
      renderer.xr.setReferenceSpaceType('local')
      root.add(glass)
      root.scale.setScalar(0.155)
      root.position.set(0, -0.49, -1.47)
      camera.position.set(0, 0, 0)
      camera.rotation.set(0, 0, 0)
      glass.material.uniforms.immersive.value = true
      renderer.shadowMap.needsUpdate = true
      await renderer.xr.setSession(session)
      status.hidden = true
    } catch {
      if (xr) await xr.end().catch(() => {})
      returnToScreen()
      status.textContent = 'VR could not start. Check headset access and try again.'
      status.hidden = false
    }
  }
  const policy = document.permissionsPolicy ?? document.featurePolicy
  const xrAllowed = policy?.allowsFeature('xr-spatial-tracking') ?? true
  if (navigator.xr && xrAllowed)
    navigator.xr
      .isSessionSupported('immersive-vr')
      .then((ok) => {
        if (ok) {
          vr.hidden = false
          vr.onclick = enterVR
        }
      })
      .catch(() => {})
  render(0)
  poster.hidden = status.hidden = true
  controls.hidden = false
  if (cover) {
    window.addEventListener('message', (event) => {
      if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'winter-lens:snow')
        return
      snow.flakes.visible = event.data.enabled === true
      dirty = true
    })
    parent.postMessage('winter-lens:ready', location.origin)
  }
  renderer.setAnimationLoop(render)
}

try {
  start()
} catch (error) {
  fallback('Still view. Enable WebGL 2 for the interactive scene.')
  console.warn(error)
}
