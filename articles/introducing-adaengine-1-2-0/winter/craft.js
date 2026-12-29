import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const tau = Math.PI * 2
export const vec = (x, y, z) => new T.Vector3(x, y, z)
let seed = 12027
export const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

export function place(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export const group = (...args) => place(args[0], new T.Group(), ...args.slice(1))
export const paint = (color, roughness = 0.44, metalness = 0, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
export const lit = (color) => new T.MeshBasicMaterial({ color })
export const porcelain = paint(0xf6faff, 0.24, 0.1)
export const gold = paint(0xffbb4e, 0.21, 0.76)
export const lacquer = paint(0xb90a20, 0.29, 0.12)
export const dark = paint(0x101c35, 0.31, 0.52)
export const ice = paint(0xe6f4ff, 0.78)
export const white = lit(0xfff9df)
export const wool = paint(0xe9122c, 0.82)

export function mesh(parent, geo, mat, ...pos) {
  const m = new T.Mesh(geo, mat)
  m.castShadow = m.receiveShadow = mat.isMeshStandardMaterial
  return place(parent, m, ...pos)
}
const sphere = new T.SphereGeometry(1, 40, 28)
const bead = new T.SphereGeometry(1, 14, 10)
export function ball(p, m, x, y, z, w, h = w, d = w) {
  const obj = mesh(p, w < 0.19 ? bead : sphere, m, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export function box(p, m, x, y, z, w, h, d, r = 0.055, n = 4) {
  return mesh(p, new RoundedBoxGeometry(w, h, d, n, r), m, x, y, z)
}
export function ring(p, m, y, r, w) {
  const obj = mesh(p, new T.TorusGeometry(r, w, 12, 112), m, 0, y, 0)
  obj.rotation.x = Math.PI / 2
  return obj
}
export function lathe(p, m, points) {
  return mesh(
    p,
    new T.LatheGeometry(
      points.map((v) => new T.Vector2(...v)),
      112,
    ),
    m,
  )
}
export function line(p, m, coords, r, steps = 32) {
  const path = new T.CatmullRomCurve3(coords.map((v) => vec(...v)))
  return mesh(p, new T.TubeGeometry(path, steps, r, 9), m)
}
export function star(p, x, y, z, size) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    const radius = i % 2 ? 0.51 : 1
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * radius, Math.cos(a) * radius)
  }
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, { depth: 0.23, bevelThickness: 0.14, bevelSize: 0.11, bevelSegments: 6 })
  geo.translate(0, 0, -0.115)
  const obj = mesh(p, geo, paint(0xffca4c, 0.23, 0.55, { emissive: 0xa04705 }), x, y, z)
  obj.scale.setScalar(size)
  return obj
}

function spotTexture() {
  const data = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < 128 * 128; i++) {
    const r2 = (((i % 128) - 63.5) ** 2 + (Math.floor(i / 128) - 63.5) ** 2) / 4096
    const falloff = Math.max(0, Math.exp(-r2 * 5) - 0.007)
    data.set([255, 255, 255, Math.round(255 * falloff)], i * 4)
  }
  const map = new T.DataTexture(data, 128, 128)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
const spot = spotTexture()
export function glow(parent, x, y, z, r, color, alpha = 0.55) {
  const m = new T.SpriteMaterial({
    map: spot,
    color,
    transparent: true,
    opacity: alpha,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const obj = place(parent, new T.Sprite(m), x, y, z)
  obj.scale.set(r, r, 1)
  obj.renderOrder = 3
  return obj
}
export function shadow(p, x, y, z, w, d, opacity = 0.55) {
  const mat = new T.MeshBasicMaterial({ map: spot, transparent: true, opacity, color: 0x20345b, depthWrite: false })
  const obj = mesh(p, new T.PlaneGeometry(w, d), mat, x, y, z)
  obj.rotation.x = -Math.PI / 2
  return obj
}

// Repeated shapes share one draw per material and geometry.
export function batch(root) {
  const buckets = new Map()
  root.updateMatrixWorld(true)
  root.traverse((obj) => {
    if (!obj.isMesh || obj.material.transparent) return
    const key = obj.geometry.id + ':' + obj.material.id
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(obj)
  })
  const inv = root.matrixWorld.clone().invert()
  for (const parts of buckets.values()) {
    if (parts.length < 4) continue
    const first = parts[0]
    const combined = new T.InstancedMesh(first.geometry, first.material, parts.length)
    combined.castShadow = first.castShadow
    combined.receiveShadow = first.receiveShadow
    parts.forEach((obj, i) => {
      combined.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, obj.matrixWorld))
      obj.removeFromParent()
    })
    root.add(combined)
  }
}
