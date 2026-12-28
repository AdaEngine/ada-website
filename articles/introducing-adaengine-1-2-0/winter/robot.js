import * as T from 'three'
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
} from './craft.js'

function visor(parent) {
  // A superellipse swept around the face. The lower edge curves above the nose.
  function lens(w, h, depth) {
    const geo = new T.SphereGeometry(1, 80, 54)
    const a = geo.attributes.position
    for (let i = 0; i < a.count; i++) {
      const bend = (x) => Math.sign(x) * Math.abs(x) ** 0.66
      const x = bend(a.getX(i)),
        y = bend(a.getY(i))
      const notch = 0.115 * Math.exp(-x * x * 15) * Math.max(-y, 0) ** 3
      a.setXYZ(i, w * x, h * y + notch, depth * bend(a.getZ(i)) - 0.39 * x * x)
    }
    geo.computeVertexNormals()
    return geo
  }
  mesh(parent, lens(1.034, 0.628, 0.31), porcelain, 0, 0, 0.54)
  mesh(parent, lens(1.012, 0.588, 0.25), paint(0x9caec9, 0.18, 0.83), 0, 0, 0.665)
  mesh(parent, lens(0.989, 0.563, 0.222), dark, 0, 0, 0.71)
  const glass = new T.ShaderMaterial({
    vertexShader: `
    varying vec3 vN,vV;
    varying vec3 pos;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      pos=position;
      vN=normalMatrix*normal;
      vV=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader: `
    varying vec3 vN,vV,pos;
    void main(){
      vec3 n=normalize(vN),v=normalize(vV);
      vec3 r=reflect(-v,n);
      float rim=1.-max(0.,dot(n,v));
      float a=clamp(r.y*.58+.46,0.,1.);
      vec3 c=mix(vec3(.021,.009,.061),vec3(.002,.021,.047),a);
      c+=vec3(.018,.19,.38)*pow(a,4.);
      c+=vec3(.22,.036,.19)*pow(1.-a,7.);
      float stripe=abs(r.y-.53+.27*r.x);
      c+=vec3(.24,.42,.68)*(1.-smoothstep(.128,.15,stripe))*(.5+.5*r.y);
      c+=vec3(.14,.41,.83)*pow(rim,1.31);
      c+=vec3(.7,.38,.16)*pow(max(dot(r,normalize(vec3(.95,.12,.17))),0.),12.);
      c+=vec3(.05,.46,.64)*exp(-9.*abs(pos.x+.88));
      c+=vec3(.014,.29,.26)*exp(-9.*length(vec2(abs(pos.x)-.35,pos.y)));
      c+=vec3(1.,.86,.8)*pow(max(dot(r,normalize(vec3(-.84,.35,.3))),0.),60.);
      c+=vec3(.5,.8,1.)*pow(rim,5.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  mesh(parent, lens(0.956, 0.535, 0.214), glass, 0, 0, 0.734)
  const light = lit(0xadffff)
  for (const s of [-1, 1]) {
    const coords = []
    for (let i = 0; i <= 20; i++) {
      const t = (i * Math.PI) / 20
      const x = s * 0.357 + 0.137 * Math.cos(t)
      coords.push([x, 0.143 * Math.sin(t) - 0.049, 0.975 - 0.42 * x * x])
    }
    line(parent, light, coords, 0.035)
    for (const point of [coords[0], coords[20]]) ball(parent, light, ...point, 0.035)
    box(parent, dark, s * 1.019, 0.02, 0.08, 0.105, 0.29, 0.45, 0.05)
    for (const [x, r, c] of [
      [1.05, 0.268, gold],
      [1.105, 0.223, dark],
      [1.14, 0.186, porcelain],
    ]) {
      const dial = mesh(parent, new T.CylinderGeometry(r, r, 0.073, 48), c, s * x, 0.02, 0.02)
      dial.rotation.z = Math.PI / 2
    }
    ball(parent, light, s * 1.18, 0.02, 0.02, 0.009, 0.053, 0.053)
  }
}

function hat(p) {
  const cap = group(p, 0, 0.57, -0.04)
  cap.rotation.z = 0.085
  const path = new T.CatmullRomCurve3([
    vec(0, 0, 0),
    vec(0, 0.27, 0),
    vec(-0.095, 0.56, -0.01),
    vec(-0.37, 0.78, 0),
    vec(-0.76, 0.81, 0.04),
    vec(-1.04, 0.68, 0.11),
    vec(-1.24, 0.4, 0.19),
  ])
  const rings = 58,
    count = 80
  const geo = new T.PlaneGeometry(1, 1, count, rings)
  const pos = geo.attributes.position
  for (let j = 0; j <= rings; j++) {
    const t = j / rings,
      center = path.getPoint(t),
      axis = path.getTangent(t)
    const r = 0.9 * Math.pow(1 - t, 0.96) + 0.03
    for (let k = 0; k <= count; k++) {
      const a = (k * tau) / count,
        fold = r * (1 + 0.018 * Math.sin(a * 7 + t * 15) + 0.025 * Math.cos(a * 4 - t * 5))
      pos.setXYZ(
        j * (count + 1) + k,
        center.x + axis.y * fold * Math.cos(a),
        center.y - axis.x * fold * Math.cos(a),
        center.z + 0.78 * fold * Math.sin(a),
      )
    }
  }
  geo.computeVertexNormals()
  const fabric = wool.clone()
  fabric.side = T.DoubleSide
  mesh(cap, geo, fabric)
  const fluff = paint(0xfffaf0, 0.91)
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * tau
    const puff = ball(
      cap,
      fluff,
      0.93 * Math.cos(a),
      0.02,
      0.76 * Math.sin(a),
      0.145,
      0.191 + random() * 0.024,
      0.146,
    )
    puff.rotation.y = -a
  }
  const bob = group(cap, -1.23, 0.32, 0.19)
  ball(bob, fluff, 0, 0, 0, 0.26)
  for (let i = 0; i < 105; i++) {
    const y = 1 - (2 * i) / 105,
      r = Math.sqrt(1 - y * y)
    ball(bob, fluff, 0.22 * r * Math.cos(i * 2.4), 0.22 * y, 0.22 * r * Math.sin(i * 2.4), 0.043 + random() * 0.03)
  }
}
function mitten(p, x, y, z, angle) {
  const hand = group(p, x, y, z)
  hand.rotation.z = angle
  ball(hand, wool, 0, 0.12, 0, 0.195, 0.275, 0.185)
  ball(hand, wool, 0.172, 0.074, 0.035, 0.113, 0.14, 0.12).rotation.z = -0.43
  ball(hand, ice, 0, -0.08, 0, 0.22, 0.11, 0.21)
  for (let i = 0; i < 14; i++)
    ball(hand, ice, 0.165 * Math.sin((i * tau) / 14), -0.075, 0.16 * Math.cos((i * tau) / 14), 0.061, 0.093, 0.062)
}
export function robot(parent) {
  const p = group(parent, -0.907, 0.015, 0.38)
  p.rotation.y = 0.178
  for (const s of [-1, 1]) {
    const boot = group(p, s * 0.336, 0, 0.02)
    boot.rotation.y = s * 0.18
    ball(boot, dark, 0, 0.4, 0, 0.22, 0.39, 0.23)
    box(boot, dark, 0, 0.125, 0.095, 0.572, 0.2, 0.79, 0.099)
    box(boot, porcelain, 0, 0.25, 0.095, 0.59, 0.35, 0.8, 0.165)
    box(boot, gold, 0, 0.24, 0.49, 0.185, 0.054, 0.03, 0.015)
    shadow(boot, 0, 0.019, 0.1, 1.53, 1.72, 0.92)
  }
  box(p, porcelain, 0, 0.888, 0, 1.19, 1.05, 0.984, 0.41, 7)
  ball(p, dark, 0, 0.493, 0, 0.45, 0.161, 0.395)
  box(p, dark, 0, 0.829, 0.494, 0.4, 0.155, 0.06, 0.073)
  box(p, gold, 0, 0.829, 0.53, 0.321, 0.104, 0.04, 0.05)
  for (const s of [-1, 1]) {
    ball(p, dark, s * 0.588, 1.05, 0, 0.221)
    ball(p, gold, s * 0.705, 1.02, 0, 0.125, 0.219, 0.205)
  }
  ball(p, porcelain, -0.844, 1.225, 0.07, 0.205, 0.384, 0.209).rotation.z = 0.62
  mitten(p, -1.023, 1.54, 0.21, 0.45)
  ball(p, porcelain, 0.813, 0.889, 0.083, 0.192, 0.343, 0.215).rotation.z = 0.45
  mitten(p, 0.943, 0.65, 0.235, -2.81)
  const scarf = group(p, 0, 1.314, 0)
  ball(scarf, wool, 0, 0, 0, 0.742, 0.195, 0.615)
  const tail = group(scarf, 0.393, -0.238, 0.516)
  tail.rotation.z = 0.25
  box(tail, wool, 0, 0, 0, 0.26, 0.684, 0.159, 0.079)
  for (const y of [-0.178, -0.256]) box(tail, ice, 0, y, 0.003, 0.257, 0.038, 0.16, 0.017)
  for (let i = -2; i < 3; i++) ball(tail, wool, i * 0.046, -0.335, 0, 0.028, 0.075, 0.04)
  for (let i = 0; i < 51; i++) {
    const a = (i * tau) / 51
    ball(scarf, i % 17 < 2 ? ice : wool, 0.665 * Math.cos(a), 0, 0.538 * Math.sin(a), 0.093, 0.165, 0.093)
  }
  const head = group(p, 0, 2.127, 0)
  head.rotation.z = -0.088
  box(head, porcelain, 0, 0, 0, 2.014, 1.54, 1.55, 0.645, 9)
  visor(head)
  hat(head)
  batch(p)
  return head
}
