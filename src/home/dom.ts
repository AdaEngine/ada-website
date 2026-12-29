import { t } from '../localization'

export const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
export const $$ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector))
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const motionEnabled = () =>
  !reduced.matches && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

export function mediaError() {
  return t('The video could not play. Showing a still from the project.')
}

export function label(button: HTMLElement, text: string) {
  button.setAttribute('aria-label', text)
  button.title = text
}
