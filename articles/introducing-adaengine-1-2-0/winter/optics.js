import * as T from 'three'
import { mesh, random, vec, tau } from './craft.js'

// Softbox reflections are generated in linear light, with two cool windows and warm fill.
function lightRig() {
  const w = 256,
    h = 128,
    data = new Uint16Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x / w) * tau,
        v = (y / h - 0.5) * Math.PI
      const a = Math.sin(u) * Math.cos(v),
        b = Math.sin(v),
        c = Math.cos(u) * Math.cos(v)
      const top = Math.max(0, b) * 0.72 + 0.1
      const strip = Math.abs(a + 0.59) < 0.14 && b > 0.08 && b < 0.84 ? 3.2 : 0
      const gold = c > 0.79 && b > -0.24 && b < 0.38 ? 4 : 0
      const panel = Math.abs(c + 0.35) < 0.1 && a > 0.16 ? 4.3 : 0
      const sky = b > 0.886 ? 2.45 : 0
      const rgb = [
        0.62 * top + strip + gold + panel * 0.52 + sky,
        0.8 * top + strip + gold * 0.62 + panel * 0.83 + sky,
        top + strip + gold * 0.28 + panel + sky,
      ]
      for (let i = 0; i < 4; i++) data[(y * w + x) * 4 + i] = T.DataUtils.toHalfFloat(rgb[i] ?? 1)
    }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}
export function lightScene(scene, root) {
  scene.environment = lightRig()
  scene.environmentIntensity = 0.29
  root.add(new T.HemisphereLight(0xd1e4ff, 0x5983ba, 0.54))
  const key = new T.DirectionalLight(0xffe6c6, 1.58)
  key.position.set(-4, 7, 5)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: 0.5, far: 18 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.018
  key.shadow.bias = -0.00036
  key.shadow.radius = 3
  root.add(key, key.target)
  const rim = new T.DirectionalLight(0x87ceff, 1.68)
  rim.position.set(1, 4, -3)
  root.add(rim, rim.target)
}
const vertexShader = `
  varying vec3 local;
  varying vec3 normalV;
  varying vec3 eye;
  void main(){
    local=position;
    normalV=normalMatrix*normal;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    eye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`
export function backdrop(root) {
  const sky = new T.ShaderMaterial({
    vertexShader,
    side: T.BackSide,
    depthWrite: false,
    fragmentShader: `
    varying vec3 local;
    void main(){
      vec3 d=normalize(local);
      float x=atan(d.x,-d.z),y=d.y;
      float horizon=exp(-13.*abs(y+.065));
      float wash=exp(-3.9*x*x-10.*pow(abs(y-.067),2.));
      vec3 c=vec3(.001,.003,.018)+wash*vec3(.004,.023,.082)+horizon*vec3(.024,.11,.21);
      float h=y+.007-.038*sin(11.*x)+.041*sin(6.*x);
      float curtain=exp(-(h>0.?14.:47.)*abs(h))*(.5+.33*cos(x*12.)+.043*cos(x*91.));
      c+=vec3(.003,.094,.084)*curtain;
      c=mix(vec3(.002,.011,.043),c,smoothstep(-.19,-.011,y));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  mesh(root, new T.SphereGeometry(64, 48, 32), sky, 0, 2, 0).renderOrder = -10
  // Silhouettes sit in three depth planes so the gaps change with the viewing angle.
  for (let row = 0; row < 3; row++) {
    const positions = [],
      colors = [],
      coords = []
    for (let i = 0; i < 92; i++) {
      const x = -43 + i * 0.95 + random() * 0.94,
        z = -23 + row * 6 - random() * 3
      const h = (2.65 + random() * 3.05) * (0.55 + Math.min(1, Math.abs(x) / 14) * 0.47)
      const tone = new T.Color([0x164264, 0x0d3155, 0x081f40][row]).multiplyScalar(0.77 + random() * 0.24)
      const w = h * 0.38
      positions.push(
        x - w,
        -1,
        z,
        x + w,
        -1,
        z,
        x + w,
        h - 0.63,
        z,
        x - w,
        -1,
        z,
        x + w,
        h - 0.63,
        z,
        x - w,
        h - 0.63,
        z,
      )
      coords.push(-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1)
      for (let k = 0; k < 6; k++) colors.push(...tone.toArray())
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
    const trees = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      vertexShader: `
        varying vec2 coord;
        varying vec3 tint;
        void main(){
          coord=uv;
          tint=color;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying vec3 tint;
        void main(){
          float y=coord.y;
          float hem=.78*(.955-y)+.054*sin(y*34.);
          float alpha=1.-smoothstep(hem-.093,hem+.093,abs(coord.x));
          alpha*=smoothstep(.0,.48,y)*(1.-smoothstep(.91,1.,y));
          gl_FragColor=vec4(tint,alpha*.89);
          #include <colorspace_fragment>
        }`,
    })
    mesh(root, geo, trees).renderOrder = -6 + row
  }
  const floor = new T.ShaderMaterial({
    vertexShader,
    transparent: true,
    depthWrite: false,
    fragmentShader: `
    varying vec3 local;
    void main(){
      vec2 p=local.xy;
      float r=length(p);
      vec3 c=mix(vec3(.019,.084,.162),vec3(.002,.011,.043),smoothstep(2.,9.,r));
      c+=vec3(.046,.145,.2)*exp(-abs(r-2.56)*3.);
      c*=.14+.86*smoothstep(2.19,2.92,r);
      c+=vec3(.165,.094,.035)*exp(-pow(abs(p.x-.65),2.)*.5)*smoothstep(0.,5.,-p.y)*exp(-abs(p.y)*.21);
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      c+=.002*(noise-.5);
      gl_FragColor=vec4(c,1.-smoothstep(5.,16.,r));
      #include <colorspace_fragment>
    }`,
  })
  const ground = mesh(root, new T.PlaneGeometry(36, 36), floor, 0, -0.685, 0)
  ground.rotation.x = -Math.PI / 2
  ground.renderOrder = -2
  lanterns(root)
}

function lanterns(root) {
  const coords = [],
    colors = []
  for (let i = 0; i < 80; i++) {
    const x = (random() - 0.5) * 53
    const y = 0.5 + Math.sin(x * 0.48) * 0.55 + random() ** 3 * 1.1
    coords.push(x, y, -9 - random() * 9)
    colors.push(...new T.Color(i % 4 ? 0xffbe64 : 0x86edff).toArray())
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 light;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=(33.+18.*cos(position.x*7.))*projectionMatrix[1][1]*.32;
        light=color*(.21+.18*sin(position.z*9.));
      }`,
    fragmentShader: `
      varying vec3 light;
      void main(){
        float r=2.*length(gl_PointCoord-.5);
        float soft=.4*exp(-5.*r*r);
        float disc=1.-smoothstep(.19,.32,r);
        gl_FragColor=vec4(light,soft+disc*.85);
        #include <colorspace_fragment>
      }`,
  })
  const dots = new T.Points(geo, mat)
  dots.renderOrder = -3
  root.add(dots)
}

export function flurry(root) {
  const geo = new T.BufferGeometry(),
    positions = [],
    speeds = [],
    sizes = []
  for (let i = 0; i < 1440; i++) {
    const inside = i < 300
    const z = inside ? random() * 5.88 - 2.94 : random() * 29 - 21
    const x = inside ? random() * 5.88 - 2.94 : random() * 35 - 17.5
    if (inside && Math.hypot(x, z) > 2.94) continue
    if (!inside && Math.hypot(x, z) < 3.22) continue
    positions.push(x, random(), z)
    speeds.push(0.034 + 0.06 * random())
    sizes.push((0.35 + random() ** 3) * (0.99 + Math.max(0, -z) * 0.065))
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('speed', new T.Float32BufferAttribute(speeds, 1))
  geo.setAttribute('size', new T.Float32BufferAttribute(sizes, 1))
  const uniforms = { time: { value: 0 }, pixelHeight: { value: 900 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    uniform float time,pixelHeight;
    attribute float speed,size;
    varying float alpha, blur;
    void main(){
      vec3 p=position;
      float phase=fract(p.y-time*speed);
      bool inner=length(p.xz)<3.;
      float span=inner?sqrt(max(0.,8.81-dot(p.xz,p.xz))):8.;
      p.x+=sin(time*1.35+p.z*10.+p.y*190.)*(inner?.081:.31);
      p.y=1.84+span*(2.*phase-1.);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      blur=clamp(abs(mv.z+12.)*.084,0.,1.);
      alpha=(1.-blur*.64)*smoothstep(.0,.11,min(phase,1.-phase));
      gl_PointSize=clamp(size*pixelHeight*.006*(1.+blur*3.)*12./max(2.,-mv.z),1.,57.);
    }`,
    fragmentShader: `
    varying float alpha, blur;
    void main(){
      float d=2.*length(gl_PointCoord-.5);
      float f=mix(1.-smoothstep(.3,1.,d),exp(-3.5*d*d),blur);
      gl_FragColor=vec4(.8,.937,1.,alpha*f);
      #include <colorspace_fragment>
    }`,
  })
  const flakes = new T.Points(geo, mat)
  flakes.frustumCulled = false
  flakes.renderOrder = 5
  root.add(flakes)
  return { ...uniforms, flakes }
}

export function dome(parent, texture) {
  const mat = new T.ShaderMaterial({
    vertexShader,
    transparent: true,
    depthWrite: false,
    uniforms: { frame: { value: texture }, size: { value: new T.Vector2() }, immersive: { value: false } },
    fragmentShader: `
    uniform sampler2D frame;
    uniform vec2 size;
    uniform bool immersive;
    varying vec3 normalV,eye,local;
    float band(float u,float w,float soft){return 1.-smoothstep(w,w+soft,abs(u));}
    float panel(vec2 p,vec2 halfSize,float radius){
      vec2 d=abs(p)-halfSize+radius;
      return 1.-smoothstep(radius-.024,radius+.025,length(max(d,0.))+min(max(d.x,d.y),0.));
    }
    void main(){
      vec3 n=normalize(normalV),v=normalize(eye);
      vec3 r=reflect(-v,n);
      float f=1.-clamp(dot(n,v),0.,1.);
      float fr=pow(f,2.8);
      float a=atan(r.x,r.z)+.09*sin(r.y*5.);
      vec2 p=vec2(a,asin(clamp(r.y,-1.,1.)));
      float softbox=panel(p-vec2(-1.28,.75),vec2(.42,.092),.082);
      softbox+=.5*panel(p-vec2(-1.28,.9),vec2(.41,.026),.025);
      softbox+=.46*panel(p-vec2(1.75,.28),vec2(.058,.54),.055);
      float line=band(a+1.904,.024,.047)*band(p.y-.05,.5,.21);
      float rim=band(f-.662,.007,.034)+.52*band(f-.81,.004,.015);
      vec3 shine=vec3(.35,.76,1.)*fr*.79;
      shine+=vec3(.65,.93,1.)*rim*(.23+.14*sin(9.*n.x+7.*n.y));
      shine+=vec3(.42,.77,1.)*(line*.37+softbox*.29);
      shine+=pow(max(0.,dot(r,normalize(vec3(.6,.81,.24)))),22.)*vec3(.24,.124,.044);
      shine+=vec3(.024,.068,.11)*band(a+1.28,.32,.6)*band(p.y-.74,.22,.52);
      float k=.22*fr+.048*softbox;
      vec3 col;
      if(immersive){
        col=shine;
      } else {
        vec2 uv=gl_FragCoord.xy/size;
        vec2 offset=n.xy*vec2(size.y/size.x,1.)*(.004+.056*pow(f,1.87));
        vec3 transmitted=vec3(texture2D(frame,uv-.89*offset).r,
                               texture2D(frame,uv-offset).g,
                               texture2D(frame,uv-1.11*offset).b);
        col=transmitted*(1.-k)+shine;
      }
      gl_FragColor=vec4(col,immersive?clamp(length(shine),.018,.92):1.);
      #include <colorspace_fragment>
    }`,
  })
  const shell = mesh(
    parent,
    new T.SphereGeometry(3.05, 144, 96, 0, tau, 0, Math.acos(-1.85 / 3.05)),
    mat,
    0,
    1.85,
    0,
  )
  shell.renderOrder = 9
  return shell
}
