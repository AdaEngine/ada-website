import * as THREE from 'three'

// Positions use the height of the sky as one unit. Each particle has a short
// trail of time-shifted samples of its flight, drawn in a single points pass.
function startShow() {
  const canvas = document.querySelector('#fireworks')
  const heading = document.querySelector('#celebrate h2')
  if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) return

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(53.13, 1, 0.1, 5)
  camera.position.z = 1

  const positions = []
  const samples = []
  // A fixed seed keeps the still frame identical when motion is disabled.
  let seed = 120
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  for (let i = 0; i < 980; i++) {
    positions.push(random() - 0.5, random() - 0.5, 0)
    samples.push(-1, random(), random(), 0)
  }
  for (let shell = 0; shell < 5; shell++) {
    for (let i = 0; i < 165; i++) {
      const angle = random() * Math.PI * 2
      const z = 2 * random() - 1
      const speed = (0.48 + random() * 0.28) * (i < 36 ? 0.53 : 1)
      const radius = Math.sqrt(1 - z * z) * speed
      const t = random()
      const light = random()
      for (let j = 0; j < 17; j++) {
        positions.push(Math.sin(angle) * radius, Math.cos(angle) * radius, z * speed)
        samples.push(shell, t, light, j / 16)
      }
    }
    for (let i = 0; i < 92; i++) {
      positions.push(random() - 0.5, random() - 0.5, 0)
      samples.push(shell, random(), random(), 2 + i / 92)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('spark', new THREE.Float32BufferAttribute(samples, 4))
  const uniforms = { clock: { value: 0 }, aspect: { value: 1 }, pixels: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 spark;
      uniform float clock, aspect, pixels;
      varying vec3 tint;
      varying float strength;
      void main() {
        float shell = spark.x, seed = spark.y, light = spark.z, trail = spark.w;
        vec3 p = position;
        float size;
        if (shell < 0.) {
          p.x *= aspect;
          tint = mix(vec3(.58,.8,1.),vec3(1.,.84,.49),seed);
          strength = (.21 + light * .56) * (.8 + .2 * sin(clock * 2. + seed * 31.));
          size = 1.4 + 3.8 * pow(light,5.);
        } else {
          // The first three shells form a gold and blue opening tableau.
          float start = shell == 0. ? .76 : shell == 1. ? .49 : shell == 2. ? .28 : shell == 3. ? 3.65 : 2.15;
          float time = mod(clock + start + .86, 5.2) - .86;
          float wave = floor((clock + start + .86) / 5.2);
          float base = shell == 0. ? -.34 : shell == 1. ? .33 : shell == 2. ? -.025 : shell == 3. ? -.24 : .22;
          float x = base + .057 * sin(7.3 * wave + shell);
          float y = .19 + .094 * sin(shell * 2.7 + .25 + wave * 4.);
          float scale = clamp(aspect * .55,.49,1.);
          if (aspect < 1.25) y = .265 + .075 * sin(shell * 4. + wave * 3.);
          vec3 center = vec3(x * aspect, y, 0.);
          float palette = mod(shell + wave, 4.);
          tint = palette < .5 ? vec3(1.,.58,.18) : palette < 1.5 ? vec3(.32,.68,1.) :
                 palette < 2.5 ? vec3(1.,.39,.46) : vec3(.35,1.,.84);
          if (trail >= 2.) {
            float tail = trail - 2.;
            float flight = clamp(1. + time / .86 - tail * .44,0.,1.);
            p = center + vec3(.10 * sign(x) * (flight-1.), -(y+.51)*pow(1.-flight,1.55), 0.);
            p.xy += position.xy * (.004 + tail * .028);
            strength = (1.-tail) * .75 * (1.-smoothstep(-.07,.03,time));
            tint = vec3(1.,.72,.35);
            size = 3. + 5. * light;
          } else {
            float t = time - trail * (.12 + .25 * seed);
            float drag = (1. - exp(-2.2 * max(t,0.))) / 2.2;
            p = center + scale * (position * drag - vec3(0., .123 * t*t, 0.));
            float life = 1.14 + .89 * light;
            float fade = 1. - smoothstep(.34 * life,life,t);
            float glitter = .7 + .3 * sin(19. * t + 200. * seed);
            strength = step(.0,t) * fade * pow(1.-trail,1.7) * glitter;
            if (trail == 0.) strength *= 2.1;
            tint = mix(tint, vec3(1.,.97,.80), .54 * light * (1.-trail));
            size = (3.3 + light * 3.8) * (1. - .6 * trail);
          }
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        gl_PointSize = pixels * size / gl_Position.w;
        if (strength < .009) gl_Position = vec4(2.,2.,2.,1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float strength;
      void main() {
        vec2 uv = gl_PointCoord * 2. - 1.;
        float r2 = dot(uv, uv);
        float glow = exp(-12. * r2) + .21 * exp(-3. * r2);
        gl_FragColor = vec4(tint, min(1., glow * strength));
      }
    `,
  })
  const particles = new THREE.Points(geometry, material)
  particles.frustumCulled = false
  scene.add(particles)

  // A small lettering design for this heading. Each contour starts at a point,
  // then follows straight segments or quadratic curves in 100-unit capitals.
  function contour(x, y, points) {
    const shape = new THREE.Shape()
    shape.moveTo(x + points[0][0], y + points[0][1])
    for (const [a, b, c, d] of points.slice(1)) {
      if (c === undefined) shape.lineTo(x + a, y + b)
      else shape.quadraticCurveTo(x + a, y + b, x + c, y + d)
    }
    shape.closePath()
    return shape
  }

  function greetingMeshes() {
    const gold = []
    const snow = []
    let left = 0
    function letter(width, outline, hole) {
      const shape = contour(left, 0, outline)
      if (hole) shape.holes.push(contour(left, 0, hole))
      gold.push(shape)
      left += width + 12
    }
    function cap(offset, y, width) {
      const w = width
      snow.push(
        contour(left + offset, y, [
          [-2, 0],
          [-2, 7, w * 0.26, 7],
          [w * 0.48, 14, w * 0.72, 7],
          [w + 3, 8, w + 2, -1],
          [w + 1, -5, w * 0.81, -3],
          [w * 0.7, -2, w * 0.68, -7],
          [w * 0.6, -13, w * 0.53, -6],
          [w * 0.48, -2, w * 0.27, -4],
          [-3, -7, -2, 0],
        ]),
      )
    }
    function lowerA() {
      letter(
        68,
        [
          [45, 6],
          [38, -2, 24, -2],
          [-1, -2, 0, 20],
          [0, 43, 43, 43],
          [43, 53, 30, 53],
          [17, 53, 9, 47],
          [4, 62],
          [17, 71, 35, 71],
          [67, 71, 67, 43],
          [67, 0],
          [47, 0],
        ],
        [
          [44, 30],
          [22, 30, 22, 20],
          [22, 14, 30, 14],
          [44, 14, 44, 26],
        ],
      )
    }
    function lowerE() {
      letter(
        70,
        [
          [69, 27],
          [24, 27],
          [26, 15, 42, 15],
          [54, 15, 63, 21],
          [68, 6],
          [57, -2, 38, -2],
          [0, -2, 0, 35],
          [0, 71, 36, 71],
          [73, 71, 69, 27],
        ],
        [
          [23, 42],
          [48, 42],
          [47, 55, 36, 55],
          [26, 55, 23, 42],
        ],
      )
    }

    cap(-1, 99, 26)
    cap(56, 99, 25)
    letter(80, [
      [0, 0],
      [0, 100],
      [24, 100],
      [24, 62],
      [56, 62],
      [56, 100],
      [80, 100],
      [80, 0],
      [56, 0],
      [56, 40],
      [24, 40],
      [24, 0],
    ])
    lowerA()
    for (let i = 0; i < 2; i++) {
      if (i === 0) cap(26, 69, 32)
      letter(
        73,
        [
          [0, -24],
          [0, 69],
          [21, 69],
          [22, 62],
          [30, 71, 44, 71],
          [73, 71, 73, 35],
          [73, -2, 43, -2],
          [31, -2, 23, 5],
          [23, -24],
        ],
        [
          [23, 35],
          [23, 17, 36, 17],
          [50, 17, 50, 35],
          [50, 53, 36, 53],
          [23, 53, 23, 35],
        ],
      )
    }
    letter(75, [
      [0, 69],
      [25, 69],
      [38, 27],
      [51, 69],
      [75, 69],
      [49, 0],
      [40, -31, 5, -24],
      [8, -6],
      [24, -9, 26, 2],
    ])
    left += 30

    cap(-1, 99, 26)
    letter(85, [
      [0, 0],
      [0, 100],
      [24, 100],
      [62, 42],
      [62, 100],
      [85, 100],
      [85, 0],
      [61, 0],
      [23, 58],
      [23, 0],
    ])
    lowerE()
    cap(73, 68, 24)
    letter(99, [
      [0, 69],
      [22, 69],
      [32, 29],
      [41, 69],
      [58, 69],
      [68, 29],
      [77, 69],
      [99, 69],
      [80, 0],
      [57, 0],
      [49, 33],
      [41, 0],
      [18, 0],
    ])
    left += 28

    cap(0, 99, 27)
    cap(59, 99, 26)
    letter(86, [
      [0, 100],
      [27, 100],
      [43, 64],
      [59, 100],
      [86, 100],
      [55, 41],
      [55, 0],
      [31, 0],
      [31, 41],
    ])
    lowerE()
    lowerA()
    cap(25, 69, 25)
    letter(50, [
      [0, 0],
      [0, 69],
      [21, 69],
      [22, 57],
      [31, 73, 50, 70],
      [49, 48],
      [24, 53, 24, 28],
      [24, 0],
    ])
    left += 4
    cap(0, 99, 26)
    letter(0, [
      [4, 32],
      [0, 100],
      [26, 100],
      [22, 32],
    ])
    gold.push(
      contour(left - 10, 0, [
        [0, 11],
        [0, 23, 13, 23],
        [26, 23, 26, 11],
        [26, -2, 13, -2],
        [0, -2, 0, 11],
      ]),
    )

    const span = left - 12 + 26
    const placement = { value: [0, 0, 1, 1] }
    function layer(shapes, ice) {
      const geometry = new THREE.ExtrudeGeometry(shapes, {
        curveSegments: 10,
        depth: ice ? 4 : 15,
        bevelThickness: 2,
        bevelSize: ice ? 1 : 2,
        bevelSegments: 3,
      })
      geometry.translate(-span / 2, -40, ice ? 17 : 0)
      const finish = new THREE.ShaderMaterial({
        uniforms: { placement, clock: uniforms.clock, ice: { value: ice } },
        vertexShader: `
          uniform vec4 placement;
          varying vec3 surface;
          varying vec2 local;
          void main() {
            local = position.xy;
            surface = normal;
            vec2 p = position.xy;
            // Tilt the extrusion toward the viewer and bow the baseline.
            p.x += (position.z-12.) * (.18 + .00031 * p.x);
            p.y += .53 * (position.z-12.) + 9. - .000071 * p.x * p.x;
            gl_Position = vec4(placement.xy + p * placement.zw, -.02 * position.z, 1.);
          }
        `,
        fragmentShader: `
          uniform float clock;
          uniform bool ice;
          varying vec3 surface;
          varying vec2 local;
          void main() {
            vec3 n = normalize(surface);
            float light = dot(n, normalize(vec3(-.52,.83,.33)));
            float t = clamp((local.y + 42.) * .01, 0., 1.);
            vec3 color;
            if (ice) {
              color = mix(vec3(.32,.68,.94),vec3(.97,1.,1.),smoothstep(-.86,.24,light));
            } else {
              vec3 face = mix(vec3(1.,.61,.12), vec3(1.,.97,.70), t);
              face += vec3(.06,.13,.17) * pow(1.-t,5.);
              float gloss = smoothstep(.49,.53,t + .06*sin(local.x * .019));
              face += gloss * vec3(0.,.065,.13);
              vec3 edge = mix(vec3(.45,.16,.045),vec3(1.,.67,.17),light*.5+.5);
              edge += vec3(.45,.51,.55)*smoothstep(.15,.83,light);
              color = mix(edge,face,smoothstep(.86,1.,n.z));
              float shine = local.x - local.y * .48 - 835. * sin(clock * .48 - .47);
              color += vec3(.05,.20,.43) * exp(-shine * shine * .00029);
            }
            gl_FragColor = vec4(color,1.);
          }
        `,
      })
      const mesh = new THREE.Mesh(geometry, finish)
      mesh.frustumCulled = false
      scene.add(mesh)
    }
    layer(gold, false)
    layer(snow, true)
    return (box, sky) => {
      const scale = box.width / (span + 26)
      placement.value = [
        (2 * (box.left + box.width / 2 - sky.left)) / sky.width - 1,
        1 - (2 * (box.top + box.height / 2 - sky.top)) / sky.height,
        (2 * scale) / sky.width,
        (2 * scale) / sky.height,
      ]
    }
  }
  const placeHeading = greetingMeshes()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false
  let frame = 0
  let lastTime = 0
  function draw(now) {
    if (lastTime) uniforms.clock.value += (now - lastTime) / 1000
    lastTime = now
    if (uniforms.clock.value >= 4.9) {
      // Finish the short show on the opening tableau.
      uniforms.clock.value = 0
      renderer.render(scene, camera)
      return
    }
    renderer.render(scene, camera)
    frame = requestAnimationFrame(draw)
  }
  function sync() {
    cancelAnimationFrame(frame)
    lastTime = 0
    if (!visible || motion.matches) uniforms.clock.value = 0
    renderer.render(scene, camera)
    if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(draw)
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    uniforms.pixels.value = Math.min(1.75, window.devicePixelRatio)
    renderer.setPixelRatio(uniforms.pixels.value)
    renderer.setSize(width, height, false)
    uniforms.aspect.value = camera.aspect = width / height
    camera.updateProjectionMatrix()
    placeHeading(heading.getBoundingClientRect(), canvas.getBoundingClientRect())
    sync()
    heading.classList.add('sculpted')
  }
  const layout = new ResizeObserver(resize)
  layout.observe(canvas)
  layout.observe(heading)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(canvas)
  motion.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame)
    heading.classList.remove('sculpted')
  })
  canvas.addEventListener('webglcontextrestored', resize)
  resize()
}

startShow()
