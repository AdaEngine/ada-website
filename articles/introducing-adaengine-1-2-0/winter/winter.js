import * as T from 'three'
import adaMark from './ada.svg?raw'
import {
  ball,
  box,
  group,
  dark,
  gold,
  ice,
  lacquer,
  lit,
  paint,
  mesh,
  porcelain,
  wool,
  vec,
  line,
  tau,
  random,
  shadow,
  batch,
  star,
  glow,
  ring,
  lathe,
  white,
} from './craft.js'

function bough(parent, y, r, h, mat, snow, phase) {
  const n = 96
  // The curved hem of each layer has a second row of thicker snow drips.
  const profile = snow
    ? [
        [0.02, 0.15],
        [0.68, 0.125],
        [0.88, 0.134],
        [0.933, 0.176],
        [0.94, 0.214],
        [0.91, 0.261],
        [0.812, 0.33],
        [0.68, 0.44],
        [0.48, 0.61],
        [0.273, 0.813],
        [0.14, 0.977],
        [0.09, 1.04],
        [0.001, 1.08],
      ]
    : [
        [0.01, 0],
        [0.58, -0.021],
        [0.89, -0.012],
        [0.995, 0.05],
        [1, 0.104],
        [0.94, 0.19],
        [0.71, 0.365],
        [0.4, 0.673],
        [0.01, 1.02],
      ]
  const geometry = new T.PlaneGeometry(1, 1, n, profile.length - 1)
  const a = geometry.attributes.position
  for (let j = 0; j < profile.length; j++) {
    const [rad, lift] = profile[j]
    for (let i = 0; i <= n; i++) {
      const u = (i * tau) / n
      const lobe = 0.5 + 0.5 * Math.sin(10 * u + phase)
      const actualRadius = r * rad * (1 + rad * 0.058 * lobe)
      const drip = lobe * (0.68 + 0.32 * Math.sin(3 * u + phase)) * rad ** 4
      a.setXYZ(
        j * (n + 1) + i,
        Math.sin(u) * actualRadius,
        y + h * lift - (snow ? 0.245 : 0.113) * drip,
        -Math.cos(u) * actualRadius,
      )
    }
  }
  geometry.computeVertexNormals()
  mesh(parent, geometry, mat)
}
function adaBauble(tree) {
  const ornament = group(tree, 0.043, 1.975, 0.995)
  line(
    ornament,
    gold,
    [
      [0, 0.44, 0],
      [0, 0.49, -0.072],
      [0, 0.47, -0.24],
      [0, 0.41, -0.36],
    ],
    0.013,
  )
  mesh(ornament, new T.TorusGeometry(0.051, 0.012, 8, 32), gold, 0, 0.427, 0)
  mesh(ornament, new T.CylinderGeometry(0.075, 0.104, 0.082, 28), gold, 0, 0.357, 0)
  ring(ornament, gold, 0.333, 0.097, 0.012)

  const svg = new DOMParser().parseFromString(adaMark, 'image/svg+xml').documentElement
  const [, , width, height] = svg.getAttribute('viewBox').split(' ').map(Number)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ce0523'
  ctx.fillRect(0, 0, 512, 512)
  ctx.translate(256, 246)
  ctx.scale(382 / width, 382 / width)
  ctx.translate(-width / 2, -height / 2)
  ctx.fillStyle = '#fffbec'
  for (const path of svg.querySelectorAll('path')) ctx.fill(new Path2D(path.getAttribute('d')))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const enamel = paint(0xffffff, 0.2, 0.24, { map, emissiveMap: map, emissive: 0x777777 })
  const globe = new T.SphereGeometry(0.345, 64, 40)
  // The mark is symmetric, so the same projection fits both sides of the enamel.
  const { normal, uv } = globe.attributes
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 0.5 + 0.5 * normal.getX(i), 0.5 + 0.5 * normal.getY(i))
  }
  const bauble = mesh(ornament, globe, enamel)
  bauble.rotation.set(-0.18, -0.11, 0)
}

function tree(parent) {
  const p = group(parent, 1.074, 0, -0.43)
  p.scale.set(0.93, 0.897, 0.93)
  const pine = paint(0x006756, 0.54, 0, { side: T.DoubleSide })
  const snow = ice.clone()
  snow.side = T.DoubleSide
  const ornaments = [gold, paint(0xed1328, 0.18, 0.42), paint(0x0bacba, 0.19, 0.63)]
  ball(p, paint(0x794229), 0, 0.42, 0, 0.255, 0.58, 0.255)
  shadow(p, 0, 0.027, 0, 3.54, 2.4, 0.7)
  const wire = paint(0xac6014, 0.42, 0.55)
  const bulbs = lit(0xffefb5)
  const lights = []
  for (let j = 0; j < 5; j++) {
    const r = 1.275 - 0.202 * j,
      y = 0.52 + j * 0.583,
      h = 1.28 - j * 0.055
    bough(p, y, r, h, pine, false, j * 2.7)
    bough(p, y + 0.087, r * 0.923, h - 0.078, snow, true, j * 2.7)
    const points = []
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * tau
      const d = r * (1.016 + 0.021 * Math.cos(a * 4)) + 0.012
      points.push([d * Math.cos(a), y + 0.113 + 0.088 * Math.sin(a * 4 + j), d * Math.sin(a)])
    }
    line(p, wire, points, 0.011, 80)
    for (let i = 0; i < 80; i += j > 2 ? 8 : 4) {
      const [x, b, z] = points[i]
      ball(p, bulbs, x, b, z, 0.043)
      if (z >= -0.28) lights.push(glow(p, x, b, z + 0.03, 0.45, 0xff9a22, 0.84))
    }
    const count = 10 - j
    for (let i = 0; i < count; i++) {
      if (i === 1 && (j === 2 || j === 3)) continue
      const a = ((i + 0.33 * j + 0.1) * tau) / count
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        b = y + 0.093 + 0.088 * Math.sin(a * 4 + j)
      const size = 0.134 - 0.012 * j
      ball(p, gold, x, b - 0.032, z, 0.039, 0.065, 0.039)
      ball(p, ornaments[(i + j * 2) % 3], x, b - size - 0.025, z, size)
    }
  }
  adaBauble(p)
  const topper = star(p, 0, 4.164, 0, 0.438)
  glow(p, 0, 4.164, 0.088, 1.74, 0xffb32a, 0.53)
  glow(p, 0, 4.164, 0.167, 0.71, 0xffd566, 0.37)
  placeLight(p, 0, 4.145, 0.4, 0xffa330, 1.05, 2.4)
  placeLight(p, -0.88, 1.78, 0.66, 0xff962a, 1.95, 2.75)
  return { topper, lights }
}
function placeLight(p, x, y, z, color, intensity, distance) {
  const obj = new T.PointLight(color, intensity, distance)
  obj.position.set(x, y, z)
  p.add(obj)
}
function present(p, x, z, size, angle, wrap, trim) {
  const gift = group(p, x, 0, z)
  gift.rotation.y = angle
  gift.scale.setScalar(size)
  box(gift, wrap, 0, 0.367, 0, 1, 0.743, 0.88, 0.065)
  box(gift, wrap, 0, 0.788, 0, 1.057, 0.195, 0.938, 0.045)
  box(gift, trim, 0, 0.447, 0, 0.179, 0.902, 0.95, 0.018)
  box(gift, trim, 0, 0.447, 0, 1.066, 0.902, 0.164, 0.021)
  for (const s of [-1, 1]) {
    line(
      gift,
      trim,
      [
        [0, 0.91, 0],
        [0.16 * s, 1.097, 0.03],
        [0.33 * s, 1.07, 0],
        [0.29 * s, 0.957, -0.03],
        [0, 0.91, 0],
      ],
      0.045,
    )
  }
  ball(gift, trim, 0, 0.962, 0, 0.095)
  shadow(gift, 0, 0.012, 0, 2.94, 2.63, 0.93)
}
function plinth(p) {
  const crystal = paint(0x135081, 0.16, 0.51)
  const silver = paint(0x92d6ff, 0.2, 0.77)
  const frost = paint(0x8ddfff, 0.19, 0.16, { emissive: 0x155579 })
  lathe(p, crystal, [
    [0, -0.687],
    [2.109, -0.687],
    [2.32, -0.61],
    [2.42, -0.49],
    [2.37, -0.35],
    [2.369, -0.226],
    [2.46, -0.143],
    [2.45, -0.08],
    [0, -0.08],
  ])
  ring(p, gold, -0.603, 2.329, 0.039)
  ring(p, frost, -0.54, 2.37, 0.047)
  ring(p, silver, -0.486, 2.4, 0.02)
  ring(p, gold, -0.229, 2.407, 0.025)
  ring(p, frost, -0.12, 2.447, 0.101)
  ring(p, silver, -0.144, 2.534, 0.018)
  ring(p, gold, -0.022, 2.428, 0.034)
  const flute = new T.CylinderGeometry(0.029, 0.03, 0.225, 8)
  for (let i = 0; i < 168; i++) {
    const phi = (tau * i) / 168
    mesh(p, flute, crystal, 2.377 * Math.sin(phi), -0.359, 2.377 * Math.cos(phi)).rotation.y = phi
  }
  lathe(p, ice, [
    [0, -0.18],
    [2.271, -0.18],
    [2.416, -0.086],
    [2.436, -0.039],
    [2.4, 0.003],
    [2.24, 0.006],
    [0, 0.006],
  ])
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36
    const h = (0.135 + 0.11 * random()) * (1 - 0.63 * Math.max(Math.sin(a), 0))
    ball(p, ice, 2.18 * Math.cos(a), -0.021, 2.18 * Math.sin(a), 0.259, h, 0.237)
  }
}
export function landscape(root) {
  const base = group(root)
  plinth(base)
  const ornaments = tree(base)
  present(base, 1.51, 0.85, 0.77, -0.32, lacquer, gold)
  present(base, 0.749, 1.339, 0.597, 0.29, paint(0x0a8f96, 0.3, 0.2), gold)
  present(base, 1.356, 1.52, 0.451, -0.129, porcelain, lacquer)
  for (let i = 0; i < 8; i++) {
    const phi = (i * tau) / 8 + 0.221,
      x = 1.93 * Math.cos(phi),
      z = 1.93 * Math.sin(phi)
    if (x > 0 && z > 0) continue
    ball(base, i % 2 ? gold : lacquer, x, 0.116, z, 0.127)
    shadow(base, x, 0.018, z, 0.57, 0.53, 0.54)
  }
  batch(base)
  return ornaments
}
