import { t } from '../localization'
import { releasePreview } from '../content'
import { renderComparison } from './comparison'
import { renderNews, renderShowcases, renderExamples } from './sections'
import { setupStory } from './story'
import { setupExamples } from './examples'
import './home.css'
import './discover.css'

export type LinkBuilder = (path: string) => string

export function renderHomeContent(hrefFor: LinkBuilder, assetFor: LinkBuilder, latest: string) {
  const releaseURL = assetFor(releasePreview.path)
  return `
  <svg class="definitions" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <symbol id="play" viewBox="0 0 24 24"><path d="M7 4.7a1 1 0 0 1 1.5-.85l12 7.3a1 1 0 0 1 0 1.7l-12 7.3A1 1 0 0 1 7 19.3Z" fill="currentColor" stroke="none"/></symbol>
    <symbol id="arrow" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></symbol>
    <symbol id="down" viewBox="0 0 24 24"><path d="M5 9.5 12 16l7-6.5"/></symbol>
    <symbol id="download" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></symbol>
    <symbol id="expand" viewBox="0 0 24 24"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></symbol>
    <symbol id="fit" viewBox="0 0 24 24"><path d="M4 10h6V4m4 0v6h6m0 4h-6v6m-4 0v-6H4"/></symbol>
    <symbol id="close" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></symbol>
    <symbol id="check" viewBox="0 0 24 24"><path d="m4 12.5 5 5L20 6.5"/></symbol>
  </svg>
  <main>
    <section class="story" id="top" aria-labelledby="headline">
      <div class="stage">
        <div class="intro">
          <div class="landscape" aria-hidden="true">
            <div class="film-plane">
              <img src="${assetFor('showcases/home/crossing.jpg')}" width="1440" height="810" alt="" fetchpriority="high">
              <video id="crossing" width="1536" height="864" muted playsinline preload="none" disablepictureinpicture></video>
            </div>
          </div>
          <div class="scrim" aria-hidden="true"></div>
          <div class="gulls" aria-hidden="true">
            <svg viewBox="0 0 42 21" width="36" height="18">
              <path class="wing" d="M21 13Q12 2 0 4Q13 6 21 17Q31 7 42 5Q30 4 21 13"/>
              <path d="M16 13q4-1 6 0l4 4-5-1Z"/>
            </svg>
            <svg viewBox="0 0 42 21" width="24" height="12">
              <path class="wing" d="M21 13Q12 2 0 4Q13 6 21 17Q31 7 42 5Q30 4 21 13"/>
              <path d="M16 13q4-1 6 0l4 4-5-1Z"/>
            </svg>
            <svg viewBox="0 0 42 21" width="30" height="15">
              <path class="wing" d="M21 13Q12 2 0 4Q13 6 21 17Q31 7 42 5Q30 4 21 13"/>
              <path d="M16 13q4-1 6 0l4 4-5-1Z"/>
            </svg>
          </div>
          <canvas id="water" width="1440" height="810" aria-hidden="true"></canvas>
          <div class="wrap hero">
            <div class="copy">
              <h1 id="headline"><span>${t('Build 2D & 3D games')}</span> <span>${t('with AI agents')}</span></h1>
              <p><span>${t('AdaEngine is open source and written in Swift. Ask an agent to light a scene and run it in Ada Studio.')}</span></p>
              <div class="hero-actions">
                <a class="primary" href="${hrefFor('/build')}">${t('Build with Ada')}</a>
                <a class="plain release-link" href="${releaseURL}#movie-maker" hreflang="en">
                  <span>${t('Making the film')}</span><svg aria-hidden="true"><use href="#arrow"/></svg>
                </a>
              </div>
            </div>
            <div class="hero-foot">
              <button type="button" id="watch" class="watch" aria-haspopup="dialog">
                <span class="reel"><svg aria-hidden="true"><use href="#play"/></svg></span>
                <span class="film-caption"><strong>Storm Pass</strong><span><span>${t('Watch film')}</span> · 0:16</span></span>
              </button>
              <a class="descend" href="#studio"><span>${t('Behind the scene')}</span>
                <svg aria-hidden="true"><use href="#down"/></svg>
              </a>
            </div>
          </div>
        </div>

        <section class="editor" aria-labelledby="studio-title">
          <div class="workspace">
            <div class="editor-title">
              <h2 id="studio-title" tabindex="-1">${t('You control every frame.')}</h2>
            </div>
            <div class="screen-space">
              <button class="screen" id="inspect" type="button" aria-haspopup="dialog" aria-label="${t('Enlarge Ada Studio screenshot')}">
                <img id="studio-image" src="${assetFor('showcases/home/studio.png')}" width="3840" height="2088" data-viewport="760 189 2580 1451"
                     alt="${t('A rover crosses the river in Storm Pass. Ada Studio shows the Ford camera settings and the animation timeline.')}" decoding="async">
                <span class="enlarge"><svg aria-hidden="true"><use href="#expand"/></svg></span>
              </button>
            </div>
            <div class="editor-note">
              <p>${t('Storm Pass tech demo')}</p>
              <a class="primary" href="${hrefFor('/download')}">
                <svg aria-hidden="true"><use href="#download"/></svg><span>${t('Download Ada Studio')}</span>
              </a>
            </div>
          </div>
        </section>
      </div>
      <div class="studio-stop" id="studio" aria-hidden="true"></div>
    </section>
    ${renderNews(hrefFor, assetFor, releaseURL, latest)}
    ${renderShowcases(hrefFor, assetFor)}
    ${renderComparison(assetFor)}
    ${renderExamples(hrefFor, assetFor)}
  </main>
  <dialog id="viewer" aria-labelledby="media-title">
    <div class="dialog-body">
      <header class="dialog-bar">
        <h2 id="media-title">Storm Pass</h2>
        <button id="zoom" class="icon" type="button" hidden><svg aria-hidden="true"><use href="#expand"/></svg></button>
        <button id="dismiss" class="icon" type="button" aria-label="${t('Close')}" autofocus><svg aria-hidden="true"><use href="#close"/></svg></button>
      </header>
      <div class="media-view">
        <img id="still" width="1600" height="870" alt="" hidden>
        <video id="clip" width="1280" height="720" controls muted playsinline preload="none" hidden></video>
      </div>
      <p class="status" id="status" aria-live="polite" hidden></p>
    </div>
  </dialog>
  `
}

export function setupHome(assetFor: LinkBuilder) {
  setupStory(assetFor)
  setupExamples()
}
