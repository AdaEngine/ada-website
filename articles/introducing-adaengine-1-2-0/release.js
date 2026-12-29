import './scene-reveal.js'
import './release-navigation.ts'

const viewer = document.querySelector('dialog')
const caption = viewer.querySelector('#caption')
const picture = viewer.querySelector('img')
const fullSize = viewer.querySelector('a')

// Keep the source SVG intact. A low-resolution canvas illustrates the effect
// independently of the engine capture linked in the Shader Editor article.
const demo = document.querySelector('.shader-demo')
const icon = demo.querySelector('img')
function showPixelComparison() {
  const sample = demo.querySelector('canvas')
  const context = sample.getContext('2d')
  if (!context) return
  context.drawImage(icon, 0, 0, sample.width, sample.height)
  const split = demo.querySelector('input')
  function updateSplit() {
    demo.style.setProperty('--split', split.value + '%')
    split.setAttribute('aria-valuetext', split.value + '% original, ' + (100 - split.value) + '% pixelated')
  }
  split.addEventListener('input', updateSplit)
  updateSplit()
  demo.querySelector('.split-control').hidden = false
}
if (icon.complete && icon.naturalWidth) showPixelComparison()
else icon.addEventListener('load', showPixelComparison, { once: true })

for (const link of document.querySelectorAll('.zoom')) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    caption.textContent = link.dataset.caption || link.querySelector('img').alt
    fullSize.href = link.href
    picture.src = link.href
    viewer.showModal()
  })
}

viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close()
})

const globe = document.querySelector('#winter-lens')
const weather = document.querySelector('#weather')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function setSnow(enabled) {
  document.body.classList.toggle('snowing', enabled)
  weather.setAttribute('aria-pressed', String(enabled))
  weather.querySelector('span').textContent = enabled ? 'on' : 'off'
  globe.contentWindow.postMessage({ type: 'winter-lens:snow', enabled }, location.origin)
}

window.addEventListener('message', (event) => {
  if (
    event.origin !== location.origin ||
    event.source !== globe.contentWindow ||
    event.data !== 'winter-lens:ready'
  )
    return
  setSnow(weather.getAttribute('aria-pressed') === 'true')
})
weather.hidden = false
setSnow(!reducedMotion.matches)
weather.addEventListener('click', () => setSnow(weather.getAttribute('aria-pressed') !== 'true'))
reducedMotion.addEventListener('change', () => setSnow(!reducedMotion.matches))

// Keep the second WebGL context off the initial load path.
const footer = document.querySelector('#celebrate')
if (window.IntersectionObserver) {
  const loadShow = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      loadShow.disconnect()
      import('./fireworks.js').catch(() => {
        /* The HTML greeting remains visible. */
      })
    },
    { rootMargin: '400px' },
  )
  loadShow.observe(footer)
}
