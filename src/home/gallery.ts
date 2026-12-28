import { t } from '../localization'
import { releasePreview } from '../content'
import { $, $$, label, motionEnabled, mediaError } from './dom'
import type { LinkBuilder } from './index'

export function setupGallery(assetFor: LinkBuilder, updateFilm: () => void) {
  const screenButton = $('#inspect')
  const studioImage = $<HTMLImageElement>('#studio-image')
  const games = $('#games')
  const shots = $$('.shot')
  const rover = $('#rover')
  const viewer = $<HTMLDialogElement>('#viewer')
  const still = $<HTMLImageElement>('#still')
  const clip = $<HTMLVideoElement>('#clip')
  const statusText = $('#status')
  const mediaView = $('.media-view')
  const root = document.documentElement
  const selection = history.state?.showcase
  let current = Math.max(
    0,
    shots.findIndex((shot) => shot.dataset.game === selection?.game),
  )
  const clips: Record<string, { name: string; description: string; title: string }> = {
    medival: {
      name: 'Medival God',
      description: t('Build walls and defend the altar against a siege.'),
      title: t('Card reveal'),
    },
    norma: {
      name: 'Норма потерь',
      description: t('Clear the obstacle course at Range 06.'),
      title: t('Obstacle course'),
    },
    zerg: {
      name: 'Zerg Rush',
      description: t('Fire to the beat and dodge the Conductor’s volleys.'),
      title: t('Foundry battle'),
    },
  }
  function resetMotion() {
    rover.classList.remove('wave', 'hop', 'drive')
    label(rover, motionEnabled() ? t('Make the rover jump') : t('Change the rover’s pose'))
  }

  const roverRoad = $('.road')
  let roverSeen = !window.IntersectionObserver
  let bounceTimeout = 0
  let driveTimeout = 0
  function parkRover(travel: boolean) {
    const distance = roverRoad.clientWidth - rover.offsetWidth
    const at = !roverSeen && motionEnabled() ? -0.16 : [0.22, 0.52, 0.81][current]
    rover.style.setProperty('--car', Math.round(distance * at) + 'px')
    if (travel && motionEnabled()) {
      rover.classList.add('drive')
      clearTimeout(driveTimeout)
      driveTimeout = window.setTimeout(() => rover.classList.remove('drive'), 1530)
    }
  }
  function jump() {
    if (!motionEnabled()) {
      rover.classList.toggle('wave')
      return
    }
    clearTimeout(bounceTimeout)
    rover.classList.remove('hop')
    void rover.offsetHeight
    rover.classList.add('hop')
    bounceTimeout = window.setTimeout(() => rover.classList.remove('hop'), 1030)
  }
  rover.addEventListener('click', jump)
  if (window.IntersectionObserver) {
    const roadObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries[entries.length - 1].isIntersecting
        root.classList.toggle('on-road', visible)
        if (visible && !roverSeen) {
          roverSeen = true
          parkRover(true)
        }
      },
      { threshold: [0, 0.35] },
    )
    roadObserver.observe(roverRoad)
  }

  const gallery = $('#gallery')
  const caption = $('.game-info')
  function renderGames(index: number, animate = true) {
    current = (index + shots.length) % shots.length
    const game = shots[current].dataset.game!
    for (const [i, shot] of shots.entries()) {
      const side = i === current ? 'center' : i === (current + 1) % shots.length ? 'next' : 'prev'
      const wraps = side !== 'center' && shot.dataset.place !== side && shot.dataset.place !== 'center'
      if (wraps && animate && motionEnabled()) {
        shot.classList.add('cross')
        requestAnimationFrame(() => requestAnimationFrame(() => shot.classList.remove('cross')))
      }
      shot.dataset.place = side
      shot.tabIndex = side === 'center' ? 0 : -1
      if (side === 'center') shot.setAttribute('aria-haspopup', 'dialog')
      else shot.removeAttribute('aria-haspopup')
      const action = side === 'center' ? t('Enlarge screenshot') : t('Show')
      label(shot, action + ' · ' + clips[shot.dataset.game!].name)
    }
    $('#game-title').textContent = clips[game].name
    $('#description').textContent = clips[game].description
    if (game !== 'zerg' && document.activeElement === $('#play-zerg')) $('#excerpt').focus({ preventScroll: true })
    $('#play-zerg').hidden = game !== 'zerg'
    $('#clip-label').textContent = clips[game].title
    label($('#excerpt'), clips[game].title + ' · ' + clips[game].name)
    if (animate && motionEnabled()) {
      caption.classList.remove('change')
      void caption.offsetWidth
      caption.classList.add('change')
    }
    parkRover(animate)
  }
  $('#prev').addEventListener('click', () => renderGames(current - 1))
  $('#next').addEventListener('click', () => renderGames(current + 1))
  games.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    renderGames(current + (event.key === 'ArrowLeft' ? -1 : 1))
    if ((event.target as Element).closest('.shot')) shots[current].focus({ preventScroll: true })
  })
  let finger: { x: number; y: number; id: number } | null = null
  let ignoreClickUntil = 0
  gallery.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.pointerType !== 'mouse' && (event.target as Element).closest('.shot')) {
      finger = { x: event.clientX, y: event.clientY, id: event.pointerId }
    }
  })
  gallery.addEventListener('pointercancel', () => {
    finger = null
  })
  gallery.addEventListener('pointerup', (event) => {
    if (!finger || finger.id !== event.pointerId) return
    const dx = event.clientX - finger.x,
      dy = event.clientY - finger.y
    finger = null
    if (Math.abs(dx) < 38 || Math.abs(dy) > Math.abs(dx) * 0.65) return
    ignoreClickUntil = performance.now() + 400
    renderGames(current + (dx < 0 ? 1 : -1))
  })

  let opener: HTMLElement | undefined
  let selectedStill: HTMLImageElement
  const zoomButton = $('#zoom')
  function setZoom(zoomed: boolean) {
    mediaView.classList.toggle('full', zoomed)
    zoomButton.querySelector('use')!.setAttribute('href', zoomed ? '#fit' : '#expand')
    label(zoomButton, zoomed ? t('Fit to window') : t('Zoom in'))
    if (!zoomed) {
      mediaView.scrollLeft = 0
      mediaView.scrollTop = 0
    } else {
      // At full resolution the rover sits to the right of the frame center.
      const focusX = selectedStill === studioImage ? 0.692 : 0.5
      mediaView.scrollLeft = mediaView.scrollWidth * focusX - mediaView.clientWidth / 2
      mediaView.scrollTop = (mediaView.scrollHeight - mediaView.clientHeight) / 2
    }
  }
  function status(message: string) {
    statusText.hidden = !message
    statusText.textContent = message
  }
  function openViewer(title: string, target: HTMLElement, poster: HTMLImageElement) {
    opener = target
    selectedStill = poster
    setZoom(false)
    status('')
    $('#media-title').textContent = title
    viewer.showModal()
    updateFilm()
  }
  function showStill(image: HTMLImageElement) {
    clip.hidden = true
    still.hidden = false
    zoomButton.hidden = false
    still.alt = image.alt || t('A rover crosses a flooded valley in the rain')
    still.width = image.naturalWidth || image.width
    still.height = image.naturalHeight || image.height
    still.style.setProperty('--original', (image.naturalWidth || image.width) + 'px')
    still.src = image.currentSrc || image.src
    mediaView.tabIndex = 0
  }
  function viewShot(target: HTMLElement, name: string) {
    const image = target.querySelector('img')!
    openViewer(name, target, image)
    showStill(image)
  }
  function filmError() {
    if (!viewer.open || clip.hidden) return
    clip.pause()
    showStill(selectedStill)
    status(mediaError())
  }
  function openFilm(source: string, title: string, target: HTMLElement, poster: HTMLImageElement) {
    openViewer(title, target, poster)
    still.hidden = true
    zoomButton.hidden = true
    mediaView.removeAttribute('tabindex')
    status(t('Loading video…'))
    clip.hidden = false
    clip.setAttribute('aria-label', title)
    clip.width = poster.width
    clip.height = poster.height
    clip.poster = poster.currentSrc || poster.src
    clip.src = assetFor(
      source === 'film' ? releasePreview.path + 'media/storm-pass.mp4' : 'showcases/home/' + source + '.mp4',
    )
    clip.play().catch((error) => {
      if (error.name === 'NotAllowedError') status('')
      else if (error.name !== 'AbortError') filmError()
    })
  }
  clip.addEventListener('loadedmetadata', () => {
    clip.width = clip.videoWidth
    clip.height = clip.videoHeight
  })
  clip.addEventListener('canplay', () => {
    if (!clip.hidden) status('')
  })
  clip.addEventListener('error', filmError)
  still.addEventListener('error', () => {
    if (!viewer.open || still.hidden) return
    still.hidden = zoomButton.hidden = true
    status(t('The screenshot could not load'))
  })
  zoomButton.addEventListener('click', () => setZoom(!mediaView.classList.contains('full')))
  $('#dismiss').addEventListener('click', () => viewer.close())
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer) viewer.close()
  })
  viewer.addEventListener('close', () => {
    clip.pause()
    clip.hidden = true
    still.hidden = true
    clip.removeAttribute('src')
    clip.load()
    opener?.focus({ preventScroll: true })
    updateFilm()
  })
  screenButton.addEventListener('click', () => viewShot(screenButton, t('Storm Pass in Ada Studio')))
  $('#watch').addEventListener('click', () =>
    openFilm('film', 'Storm Pass', $('#watch'), $<HTMLImageElement>('.film-plane img')),
  )
  shots.forEach((shot, index) =>
    shot.addEventListener('click', (event) => {
      if (event.detail > 0 && performance.now() < ignoreClickUntil) return
      if (current === index) viewShot(shot, clips[shot.dataset.game!].name)
      else renderGames(index)
    }),
  )
  $('#excerpt').addEventListener('click', () => {
    const shot = shots[current]
    const game = shot.dataset.game!
    openFilm(game, clips[game].name + ' · ' + clips[game].title, $('#excerpt'), shot.querySelector('img')!)
  })

  for (const image of $$<HTMLImageElement>('.shot img, .screen img')) {
    function showError() {
      image.hidden = true
      const message = document.createElement('span')
      message.className = 'error-label'
      message.textContent = t('The screenshot could not load')
      image.parentElement?.prepend(message)
    }
    if (image.complete && !image.naturalWidth) showError()
    else image.addEventListener('error', showError, { once: true })
  }
  resetMotion()
  renderGames(current, false)
  return { parkRover, resetMotion }
}
