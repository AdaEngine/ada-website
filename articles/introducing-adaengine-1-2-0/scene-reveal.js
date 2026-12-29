'use strict'

// Enhance the existing links and video in place. The normal article needs no script.
;(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const stacked = matchMedia('(max-width: 760px)')
  const clamp = (value) => Math.max(0, Math.min(1, value))
  const ease = (value) => {
    const t = clamp(value)
    return t * t * (3 - 2 * t)
  }
  const px = (value) => value.toFixed(2) + 'px'
  const create = (tag, name) => Object.assign(document.createElement(tag), { className: name })
  const scenes = []
  let paintFrame = 0
  let layoutFrame = 0

  function setup(id, label) {
    const article = document.getElementById(id)
    const copy = article.querySelector('.copy')
    const heading = copy.querySelector('h3')
    const original = article.firstElementChild
    const film = original instanceof HTMLVideoElement
    const stage = create('div', 'reveal-stage')
    const media = create('div', 'reveal-media')
    const jump = create('button', 'reveal-jump')
    const sheet = film ? create('img', 'reveal-sheet') : original
    const expand = create('span', 'expand-still')
    const image = film ? sheet : original.querySelector('img')
    let geometry
    let lastProgress
    let active = false
    let failed = false

    jump.type = 'button'
    jump.textContent = label
    jump.setAttribute('aria-controls', id)
    expand.setAttribute('aria-hidden', 'true')
    expand.textContent = '⤢'
    if (film) {
      sheet.alt = ''
      sheet.width = 3840
      sheet.height = 2088
      sheet.decoding = 'async'
    }

    function mount() {
      if (active) return
      active = true
      if (film) {
        sheet.src = article.dataset.studio
        media.append(sheet, original)
      } else {
        sheet.classList.add('reveal-sheet')
        media.append(sheet, expand)
      }
      heading.tabIndex = -1
      stage.append(jump, media, copy)
      article.append(stage)
      article.classList.add('reveal')
    }

    function reset() {
      if (!active) return
      active = false
      geometry = null
      lastProgress = null
      article.classList.remove('reveal')
      for (const key of ['--stage-height', '--travel', '--pin-top']) article.style.removeProperty(key)
      original.classList.remove('reveal-sheet')
      for (const key of ['transform', 'left', 'top', 'width', 'height']) original.style.removeProperty(key)
      copy.inert = false
      copy.style.removeProperty('opacity')
      copy.style.removeProperty('transform')
      heading.removeAttribute('tabindex')
      article.replaceChildren(original, copy)
    }

    function measure() {
      if (
        failed ||
        reduce.matches ||
        navigator.connection?.saveData ||
        innerHeight < 510 ||
        !CSS.supports('overflow', 'clip') ||
        !CSS.supports('position', 'sticky')
      ) {
        reset()
        return
      }
      mount()
      const mobile = stacked.matches
      const width = article.clientWidth
      // Let the real copy set the minimum. Text zoom must never put the guide off screen.
      const fit = mobile
        ? media.offsetHeight + 16 + copy.offsetHeight
        : Math.max(media.offsetHeight, copy.offsetHeight)
      const height = Math.ceil(mobile ? fit : Math.max(fit, Math.min(width * 0.554, innerHeight * 0.82)))
      if (height + 30 > innerHeight || width < 285) {
        reset()
        return
      }
      const top = Math.min(158, Math.round((innerHeight - height) * 0.46))
      const travel = Math.round(Math.min(mobile ? 400 : 800, innerHeight * (mobile ? 0.43 : 0.78)))
      article.style.setProperty('--pin-top', px(top))
      article.style.setProperty('--travel', px(travel))
      article.style.setProperty('--stage-height', px(height))
      const w = media.offsetWidth
      const h = media.offsetHeight
      const x = mobile ? 0 : media.offsetLeft
      const y = mobile ? 0 : media.offsetTop
      const frameWidth = mobile ? w : width
      const frameHeight = mobile ? h : height
      // Pixel bounds of Storm Pass in the 3840 × 2088 capture. Keep native controls
      // at actual size while the frame shrinks, even when it fills the whole stage.
      const view = { x: 760 / 3840, y: 189 / 2088, w: 2580 / 3840, h: 1451 / 2088 }
      const wide = frameWidth / frameHeight > 2.15
      const crop = film
        ? view
        : wide
          ? { x: 0.208, y: 0.22, w: 0.59, h: 0.6 }
          : { x: 0.245, y: 0.236, w: 0.488, h: 0.566 }
      const scale = Math.max(frameWidth / (crop.w * w), frameHeight / (crop.h * h))
      const fitScale = Math.min(frameWidth / w, frameHeight / h)
      geometry = {
        top,
        travel,
        w,
        h,
        x,
        y,
        frameWidth,
        frameHeight,
        view,
        mobile,
        scale,
        fitScale,
        centeredX: (frameWidth - w * fitScale) / 2 - x,
        centeredY: (frameHeight - h * fitScale) / 2 - y,
        left: frameWidth / 2 - x - (crop.x + crop.w / 2) * w * scale,
        upper: frameHeight / 2 - y - (crop.y + crop.h / 2) * h * scale,
      }
      lastProgress = null
    }

    function update() {
      if (!geometry) return
      const g = geometry
      const p = clamp((g.top - article.getBoundingClientRect().top) / g.travel)
      if (p === lastProgress) return
      lastProgress = p
      // First fit the entire Studio capture. Then slide it beside the explanation.
      // The phone layout already has the text below the shot, so it only zooms out.
      const pull = ease((p - 0.02) / (g.mobile ? 0.88 : 0.495))
      const dock = g.mobile ? 0 : ease((p - 0.56) / 0.395)
      const scale = (g.scale * (1 - pull) + g.fitScale * pull) * (1 - dock) + dock
      const left = (g.left * (1 - pull) + g.centeredX * pull) * (1 - dock)
      const upper = (g.upper * (1 - pull) + g.centeredY * pull) * (1 - dock)
      const reveal = g.mobile ? 1 : ease((p - 0.786) / 0.18)
      const fade = 1 - ease(p / 0.35)

      sheet.style.transform = 'translate3d(' + px(left) + ',' + px(upper) + ',0) scale(' + scale + ')'
      if (film) {
        const { x, y, w, h } = g.view
        const x1 = Math.max(-g.x, left + x * g.w * scale)
        const y1 = Math.max(-g.y, upper + y * g.h * scale)
        const x2 = Math.min(g.frameWidth - g.x, left + (x + w) * g.w * scale)
        const y2 = Math.min(g.frameHeight - g.y, upper + (y + h) * g.h * scale)
        original.style.left = px(x1)
        original.style.top = px(y1)
        original.style.width = px(x2 - x1)
        original.style.height = px(y2 - y1)
      } else {
        expand.style.opacity = String(ease((p - 0.76) / 0.18))
      }
      copy.style.opacity = String(reveal)
      copy.style.transform = 'translateY(' + px(20 * (1 - reveal)) + ')'
      copy.inert = reveal < 0.8
      if (jump === document.activeElement && fade < 0.1) original.focus({ preventScroll: true })
      jump.style.opacity = String(fade)
      jump.inert = fade < 0.1
    }

    function finish(smooth) {
      if (!geometry) return
      const dest = scrollY + article.getBoundingClientRect().top - geometry.top + geometry.travel
      window.scrollTo({ top: dest, behavior: smooth ? 'smooth' : 'instant' })
      if (!smooth) update()
    }
    jump.addEventListener('click', (event) => {
      // Keyboard activation must reach the explanation, including on short screens.
      finish(event.detail !== 0)
      if (event.detail === 0) heading.focus({ preventScroll: true })
    })
    original.addEventListener('keydown', (event) => {
      if (event.key === 'Tab' && !event.shiftKey && copy.inert) finish(false)
    })
    image.addEventListener('error', () => {
      failed = true
      reset()
    })
    if (!film && image.complete && !image.naturalWidth) failed = true
    if (film) {
      new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) original.pause()
      }).observe(original)
    }
    scenes.push({ measure, update })
  }

  function paint() {
    paintFrame = 0
    for (const scene of scenes) scene.update()
  }
  function layout() {
    layoutFrame = 0
    for (const scene of scenes) scene.measure()
    paint()
  }
  function reschedule() {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(layout)
  }
  setup('spatial-adaui', 'Show in Inspector')
  setup('movie-maker', 'Show timeline')
  layout()
  window.addEventListener('resize', reschedule)
  window.addEventListener('pageshow', reschedule)
  window.addEventListener(
    'scroll',
    () => {
      if (!paintFrame) paintFrame = requestAnimationFrame(paint)
    },
    { passive: true },
  )
  reduce.addEventListener('change', reschedule)
  document.fonts.ready.then(reschedule)
})()
