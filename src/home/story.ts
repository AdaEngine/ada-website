import { $, $$, reduced, motionEnabled } from './dom'
import { setupGallery } from './gallery'
import type { LinkBuilder } from './index'

export function setupStory(assetFor: LinkBuilder) {
  const root = document.documentElement
  const story = $('.story')
  const stage = $('.stage')
  const mast = $('.header')
  const hero = $('.hero')
  const intro = $('.intro')
  const landscape = $('.landscape')
  const plane = $('.film-plane')
  const tint = $('.scrim')
  const crossing = $<HTMLVideoElement>('#crossing')
  const editor = $('.editor')
  const workspace = $('.workspace')
  const editorStop = $('#studio')
  const behind = $('.descend')
  const space = $('.screen-space')
  const screenButton = $('#inspect')
  const studioImage = $<HTMLImageElement>('#studio-image')
  // Scene viewport in pixels of the original Studio screenshot, excluding editor panels.
  const [sceneLeft, sceneTop, sceneWidth, sceneHeight] = studioImage.dataset.viewport!.split(' ').map(Number)
  const editorLabels = [$('.editor-title'), $('.editor-note')]
  const news = $('#news')
  const viewer = $<HTMLDialogElement>('#viewer')
  const clip = $<HTMLVideoElement>('#clip')
  const water = $<HTMLCanvasElement>('#water')
  const ctx = water.getContext('2d')
  let moving = motionEnabled()
  type Layout = {
    w: number
    h: number
    zoom: number
    range: number
    focus: number
    filmWidth: number
    filmHeight: number
    scene: { x: number; y: number; w: number; h: number }
  }
  let sizes: Layout
  let filmVisible = true
  let filmBlocked = false
  let lastWanted: boolean | undefined
  let pinned = false
  let movingFrame = 0
  let focusStudio = false
  let resizer = 0
  const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
  function ease(x: number, from: number, to: number) {
    const p = clamp((x - from) / (to - from))
    return p * p * (3 - 2 * p)
  }
  function updateFilm() {
    const wanted = moving && filmVisible && !viewer.open && !document.hidden
    if (lastWanted === wanted) return
    lastWanted = wanted
    if (!wanted) {
      crossing.pause()
      clearRipples()
      return
    }
    if (filmBlocked) return
    if (!crossing.hasAttribute('src')) crossing.src = assetFor('showcases/home/ford.mp4')
    crossing.play().catch((error) => {
      if (error.name !== 'AbortError' && lastWanted) {
        filmBlocked = true
        crossing.classList.remove('ready')
      }
    })
  }
  crossing.addEventListener('playing', () => crossing.classList.add('ready'))
  crossing.addEventListener('error', () => {
    crossing.classList.remove('ready')
    filmBlocked = true
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && viewer.open) clip.pause()
    updateFilm()
  })
  function setMotion(value: boolean) {
    const previous = story.getBoundingClientRect()
    const previousStop = editorStop.getBoundingClientRect().top
    const previousChapter = news.getBoundingClientRect().top
    const nearestEditor = previousStop < -previous.top
    const wasPinned = pinned
    moving = value && !reduced.matches
    if (moving) filmBlocked = false
    gallery.resetMotion()
    root.dataset.motion = moving ? 'on' : 'off'
    layout()
    if (previous.top < 0 && wasPinned !== pinned) {
      // Keep the part the visitor is reading in view when the two layouts have different heights.
      let targetY = story.offsetTop
      if (previousChapter <= innerHeight * 0.8) {
        targetY = scrollY + news.getBoundingClientRect().top - previousChapter
      } else if (nearestEditor) {
        targetY = scrollY + editorStop.getBoundingClientRect().top - Math.min(0, previousStop)
      }
      window.scrollTo({ top: targetY, behavior: 'instant' })
    }
    draw()
  }
  reduced.addEventListener('change', () => setMotion(motionEnabled()))

  function layout() {
    pinned = moving && innerHeight >= 550
    root.classList.toggle('pan', pinned)
    if (pinned) {
      // Measure the layout boxes. The enlarged capture extends beyond the stage while scrolling.
      const style = getComputedStyle(editor)
      const available = editor.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      if (workspace.offsetHeight > available + 1 || hero.offsetHeight > innerHeight + 2) {
        pinned = false
        root.classList.remove('pan')
      }
    }
    editorStop.style.top = pinned ? '' : intro.offsetHeight + 'px'
    const bounds = stage.getBoundingClientRect()
    const shot = space.getBoundingClientRect()
    const w = intro.clientWidth
    const h = intro.clientHeight
    const scaleX = shot.width / Number(studioImage.getAttribute('width'))
    const scaleY = shot.height / Number(studioImage.getAttribute('height'))
    const scene = {
      x: shot.x - bounds.x + sceneLeft * scaleX,
      y: shot.y - bounds.y + sceneTop * scaleY,
      w: sceneWidth * scaleX,
      h: sceneHeight * scaleY,
    }
    if (pinned) {
      screenButton.style.transformOrigin = `${(sceneLeft + sceneWidth / 2) * scaleX}px ${(sceneTop + sceneHeight / 2) * scaleY}px`
    }
    const zoom = scene.w && scene.h ? Math.max(w / scene.w, h / scene.h) * 1.005 : 1
    const filmWidth = Math.max(w, (h * 16) / 9)
    const filmHeight = (filmWidth * 9) / 16
    const focus = w < h ? 0.8 : 0.64
    sizes = {
      w,
      h,
      scene,
      zoom,
      filmWidth,
      filmHeight,
      focus,
      range: Math.max(1, story.offsetHeight - stage.offsetHeight),
    }
    plane.style.width = filmWidth + 'px'
    plane.style.height = filmHeight + 'px'
    const ratio = Math.min(1.5, window.devicePixelRatio || 1)
    water.width = Math.round(w * ratio)
    water.height = Math.round(h * ratio)
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (!pinned) {
      for (const element of [hero, tint, landscape, plane, screenButton, ...editorLabels])
        element.removeAttribute('style')
      intro.inert = editor.inert = false
      stage.classList.remove('at-start', 'arrived')
    }
    draw()
    gallery.parkRover(false)
  }
  function draw() {
    movingFrame = 0
    if (!sizes?.w || !sizes.h) return
    const top = story.getBoundingClientRect().top
    const { w, h, scene, zoom, range, filmWidth, filmHeight, focus } = sizes
    const p = clamp(-top / range)
    const atStudio = pinned ? p > 0.98 : editor.getBoundingClientRect().top < 5
    mast.classList.toggle('solid', -top > h * 0.09)
    filmVisible = pinned ? p < 0.865 : top + h > 0
    updateFilm()
    if (focusStudio && atStudio) {
      focusStudio = false
      editor.inert = false
      $('#studio-title').focus({ preventScroll: true })
    }
    if (!pinned) return

    const pan = ease(p, 0.075, 0.9)
    const exit = ease(p, 0.005, 0.28)
    const reveal = ease(p, 0.62, 0.865)
    const scale = 1 + (zoom - 1) * (1 - pan)
    const centerX = w / 2 + (scene.x + scene.w / 2 - w / 2) * pan
    const centerY = h / 2 + (scene.y + scene.h / 2 - h / 2) * pan
    const width = scene.w * scale
    const height = scene.h * scale
    const x = centerX - width / 2
    const y = centerY - height / 2
    const left = Math.max(x, 0),
      upper = Math.max(y, 0)
    const visibleW = Math.min(x + width, w) - left,
      visibleH = Math.min(y + height, h) - upper
    const mediaZoom = Math.max(visibleW / filmWidth, visibleH / filmHeight)
    const filmX = left + (visibleW - filmWidth * mediaZoom) * focus
    const filmY = upper + (visibleH - filmHeight * mediaZoom) * 0.57
    const deltaX = centerX - scene.x - scene.w / 2
    const deltaY = centerY - scene.y - scene.h / 2
    const clip = [y, w - x - width, h - y - height, x].map((n) => Math.max(n, 0).toFixed(2) + 'px').join(' ')
    landscape.style.clipPath = 'inset(' + clip + ')'
    landscape.style.opacity = String(1 - reveal)
    plane.style.transform = 'translate3d(' + filmX + 'px,' + filmY + 'px,0) scale(' + mediaZoom + ')'
    screenButton.style.transform = 'translate3d(' + deltaX + 'px,' + deltaY + 'px,0) scale(' + scale + ')'
    hero.style.opacity = String(1 - exit)
    hero.style.transform = 'translateY(' + -26 * exit + 'px)'
    tint.style.opacity = String(1 - exit)
    for (const node of editorLabels) node.style.opacity = String(ease(p, 0.69, 0.95))
    intro.inert = p > 0.22
    editor.inert = p < 0.78
    stage.classList.toggle('at-start', p < 0.07)
    stage.classList.toggle('arrived', p > 0.87)
    if (p > 0.045) clearRipples()
  }
  function requestDraw() {
    if (!movingFrame) movingFrame = requestAnimationFrame(draw)
  }
  // In the pinned view only one of the two layers can take focus at once.
  for (const link of $$('a[href="#studio"]')) {
    link.addEventListener('click', () => {
      focusStudio = true
      requestDraw()
    })
  }
  window.addEventListener('scrollend', () => {
    focusStudio = false
  })
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !pinned) return
    const next = event.target === behind && !event.shiftKey
    const back =
      (event.target === screenButton || (event.target as Element)?.id === 'studio-title') && event.shiftKey
    if (!next && !back) return
    event.preventDefault()
    ;(next ? editorStop : story).scrollIntoView({ behavior: 'instant', block: 'start' })
    draw()
    ;(next ? screenButton : behind).focus({ preventScroll: true })
  })
  window.addEventListener('scroll', requestDraw, { passive: true })
  window.addEventListener(
    'resize',
    () => {
      cancelAnimationFrame(resizer)
      resizer = requestAnimationFrame(layout)
    },
    { passive: true },
  )
  window.addEventListener('pageshow', layout)

  const ripples: Array<{ x: number; y: number; start: number; size: number; splash: boolean }> = []
  let rippleFrame = 0
  let lastDrop = 0
  function clearRipples() {
    if (!ripples.length && !rippleFrame) return
    cancelAnimationFrame(rippleFrame)
    rippleFrame = 0
    ripples.length = 0
    ctx?.clearRect(0, 0, water.width, water.height)
  }
  function surface(now: number) {
    rippleFrame = 0
    if (!ctx || !moving || !filmVisible) return clearRipples()
    ctx.clearRect(0, 0, sizes.w, sizes.h)
    for (let i = ripples.length - 1; i >= 0; i--) {
      const { x, y, start, size, splash } = ripples[i]
      const elapsed = (now - start) / 930
      if (elapsed >= 1) {
        ripples.splice(i, 1)
        continue
      }
      if (splash && elapsed < 0.48) {
        ctx.fillStyle = 'rgba(217,243,250,.9)'
        for (let j = 0; j < 8; j++) {
          const time = elapsed / (0.32 + 0.05 * (j % 4))
          if (time <= 0 || time >= 1) continue
          const drift = Math.cos(2.4 * j) * size * 0.49
          const lift = (0.19 + 0.085 * (j % 3)) * size
          ctx.beginPath()
          ctx.ellipse(
            x + time * drift,
            y - 4 * lift * time * (1 - time),
            1.5 - time,
            2.7 - time * 2,
            0,
            0,
            2 * Math.PI,
          )
          ctx.fill()
        }
      }
      for (let wave = 0; wave < 3; wave++) {
        const age = elapsed - wave * 0.15
        if (age <= 0) continue
        const r = (1 - Math.pow(1 - age, 2)) * size
        const alpha = (1 - elapsed) ** 1.4 * 0.62
        ctx.beginPath()
        ctx.ellipse(x, y, r, 0.24 * r, 0, 0, Math.PI * 2)
        ctx.strokeStyle = 'rgba(207,239,250,' + alpha + ')'
        ctx.lineWidth = 1.15
        ctx.stroke()
      }
    }
    if (ripples.length) rippleFrame = requestAnimationFrame(surface)
  }
  function raindrop(event: PointerEvent) {
    if (!moving || !filmVisible || !ctx || scrollY > 20 || (event.target as Element).closest('a,button')) return
    const now = performance.now()
    if (event.type === 'pointermove' && (event.pointerType === 'touch' || now - lastDrop < 80)) return
    const depth = event.clientY / sizes.h
    if (depth < 0.68 || depth > 0.99) return
    if (event.type === 'pointerdown' && crossing.ended) crossing.play().catch(() => {})
    lastDrop = now
    const size = (21 + (depth - 0.67) * 96) * (event.type === 'pointerdown' ? 1.72 : 1)
    ripples.push({ x: event.clientX, y: event.clientY, start: now, size, splash: event.type === 'pointerdown' })
    if (!rippleFrame) rippleFrame = requestAnimationFrame(surface)
  }
  intro.addEventListener('pointermove', raindrop, { passive: true })
  intro.addEventListener('pointerdown', raindrop, { passive: true })

  const gallery = setupGallery(assetFor, updateFilm)
  if (moving) {
    intro.classList.add('arrive')
    setTimeout(() => intro.classList.remove('arrive'), 1100)
  }
  root.dataset.motion = moving ? 'on' : 'off'
  layout()
  // The route is loaded on demand, so the browser may have already tried to resolve the fragment.
  const previousY = history.state?.showcase?.scrollY
  if (window.scrollY === 0 && Number.isFinite(previousY)) {
    window.scrollTo({ top: previousY, behavior: 'instant' })
    draw()
  } else if (window.scrollY === 0 && location.hash) {
    const anchor = document.getElementById(location.hash.slice(1))
    if (anchor?.closest('main')) {
      anchor.scrollIntoView({ behavior: 'instant', block: 'start' })
      draw()
    }
  }
}
