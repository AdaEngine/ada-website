import { t } from '../localization'
import { $, $$, reduced, motionEnabled, mediaError } from './dom'

export function setupExamples() {
  const selection = history.state?.showcase
  const mast = $('.header')
  // Keep the criteria and Ada in view when the full set of columns won't fit.
  const chooser = $<HTMLSelectElement>('#engine-choice')
  const pairHeader = $('#engine-pair')
  const singleEngine = matchMedia('(width < 62rem)')
  const comparisons = $$('#engines [data-engine]:not([data-engine="ada"])')
  if ([...chooser.options].some((option) => option.value === selection?.engine)) {
    chooser.value = selection.engine
  }
  function showEngines() {
    const pair = singleEngine.matches
    const name = chooser.selectedOptions[0]?.textContent ?? chooser.value
    pairHeader.hidden = !pair
    pairHeader.setAttribute('aria-label', name)
    $('#engine-name').textContent = name
    for (const cell of comparisons) {
      cell.hidden = pair && (cell.tagName === 'TH' || cell.dataset.engine !== chooser.value)
    }
  }
  chooser.addEventListener('change', () => {
    showEngines()
    if (!motionEnabled()) return
    for (const cell of comparisons) {
      if (cell.hidden || cell.tagName !== 'TD') continue
      cell.firstElementChild?.animate?.(
        [
          { opacity: 0.35, transform: 'translateX(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 210,
          delay: (cell.parentElement as HTMLTableRowElement).rowIndex * 18,
          easing: 'ease-out',
          fill: 'backwards',
        },
      )
    }
  })
  singleEngine.addEventListener('change', showEngines)
  window.addEventListener('pageshow', showEngines)
  showEngines()
  // Draw each row once on entry, without replaying on language or engine changes.
  if (motionEnabled() && window.IntersectionObserver) {
    const marks = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue
        marks.unobserve(target)
        if (!motionEnabled()) continue
        const visible = target.querySelectorAll('td:not([hidden]) .mark')
        visible.forEach((icon, index) =>
          icon.animate?.(
            [
              { strokeDasharray: '24', strokeDashoffset: '24' },
              { strokeDasharray: '24', strokeDashoffset: '0' },
            ],
            { duration: 360, delay: index * 36, easing: 'ease-out', fill: 'backwards' },
          ),
        )
      }
    })
    for (const row of $$('#engine-table tbody tr')) {
      if (row.querySelector('.mark')) marks.observe(row)
    }
  }

  const notes = $<HTMLDetailsElement>('.engine-notes')
  if (selection?.notes) notes.open = true

  const tabs = $$('.topics [role="tab"]')
  const scope = $('.examples')
  const narrow = matchMedia('(max-width: 760px)')
  const compare = $<HTMLInputElement>('#compare')
  const comparison = $('.comparison')
  const switchMap = $('.map-switch')
  const orientation = () =>
    $('.topics').setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical')
  orientation()
  narrow.addEventListener('change', orientation)

  function choose(tab: HTMLElement, play: boolean) {
    if (tab.getAttribute('aria-selected') === 'true') return
    for (const item of tabs) {
      const current = item === tab
      const panel = document.getElementById(item.getAttribute('aria-controls')!)!
      const video = panel.querySelector('video')
      item.setAttribute('aria-selected', String(current))
      item.tabIndex = current ? 0 : -1
      panel.hidden = !current
      if (!video) continue
      if (!current) {
        video.pause()
        continue
      }
      if (!video.hasAttribute('poster') && video.dataset.poster) video.setAttribute('poster', video.dataset.poster)
      if (motionEnabled() && play && !video.error) {
        if (video.ended) video.currentTime = 0
        video.play().catch(() => {
          /* Keep the native play control and poster. */
        })
      }
    }
  }

  for (const [i, tab] of tabs.entries()) {
    tab.addEventListener('click', () => choose(tab, true))
    tab.addEventListener('keydown', (event) => {
      const keys: Record<string, number> = { Home: 0, End: tabs.length - 1, ArrowLeft: i - 1, ArrowRight: i + 1 }
      if (!narrow.matches) Object.assign(keys, { ArrowUp: i - 1, ArrowDown: i + 1 })
      if (!(event.key in keys)) return
      event.preventDefault()
      const target = tabs[(keys[event.key] + tabs.length) % tabs.length]
      choose(target, false)
      target.focus()
      const bounds = target.getBoundingClientRect()
      if (bounds.top < mast.getBoundingClientRect().bottom + 8 || bounds.bottom > innerHeight - 8) {
        target.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }
    })
  }

  const pause = () => scope.querySelectorAll('video').forEach((video) => video.pause())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  reduced.addEventListener('change', () => {
    if (reduced.matches) pause()
  })
  const visibility = window.IntersectionObserver
    ? new IntersectionObserver((entries) => {
        for (const item of entries) if (!item.isIntersecting) (item.target as HTMLVideoElement).pause()
      })
    : null
  for (const video of scope.querySelectorAll('video')) {
    visibility?.observe(video)
    video.addEventListener(
      'error',
      () => {
        const message = document.createElement('p')
        message.setAttribute('role', 'status')
        message.textContent = mediaError()
        video.controls = false
        video.after(message)
      },
      { once: true },
    )
  }
  for (const image of scope.querySelectorAll('img')) {
    function showFallback() {
      const sample = image.parentElement!
      if (sample.classList.contains('missing')) return
      sample.classList.add('missing')
      const message = document.createElement('span')
      message.setAttribute('role', 'status')
      message.textContent = t('The screenshot could not load')
      sample.append(message)
    }
    image.addEventListener('error', showFallback, { once: true })
    if (image.complete && !image.naturalWidth) showFallback()
  }

  function split() {
    const value = compare.valueAsNumber
    comparison.style.setProperty('--split', value + '%')
    compare.setAttribute(
      'aria-valuetext',
      value + '% · ' + t('13 lights') + ', ' + (100 - value) + '% · ' + t('14 lights'),
    )
    comparison.classList.toggle('all-after', value < 32)
    comparison.classList.toggle('all-before', value > 68)
  }
  const level = $('.level')
  function showMap(inGame: boolean) {
    level.classList.toggle('in-game', inGame)
    $('#tile-editor').setAttribute('aria-hidden', String(inGame))
    $('#tile-game').setAttribute('aria-hidden', String(!inGame))
    switchMap.textContent = inGame ? t('Show the tile editor') : t('Show in game')
  }
  switchMap.addEventListener('click', () => showMap(!level.classList.contains('in-game')))
  compare.addEventListener('input', split)

  // Some browsers rebuild the page on Back. Keep choices on this history entry
  // without adding a Back step or playing a clip when the reader returns.
  const previous = tabs.find((tab) => tab.id === selection?.tab)
  if (previous) choose(previous, false)
  if (selection?.inGame) showMap(true)
  if (Number.isFinite(selection?.divider)) compare.valueAsNumber = selection.divider
  split()
  window.addEventListener('pageshow', split)
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]:not([href^="#"])')
    if (!link || link.target === '_blank' || event.defaultPrevented) return
    const showcase = {
      engine: chooser.value,
      notes: notes.open,
      scrollY: window.scrollY,
      game: $('.shot[data-place="center"]').dataset.game,
      tab: scope.querySelector('[aria-selected="true"]')?.id,
      inGame: level.classList.contains('in-game'),
      divider: compare.valueAsNumber,
    }
    try {
      history.replaceState({ ...history.state, showcase }, '')
    } catch {
      /* Navigation still works when the host prevents history writes. */
    }
  })
}
