import { t } from '../localization'
import { releasePreview } from '../content'
import type { LinkBuilder } from './index'

export function renderNews(hrefFor: LinkBuilder, assetFor: LinkBuilder, releaseURL: string, latest: string) {
  return `
    <section class="chapter" id="news" aria-labelledby="news-title">
      <div class="wrap">
        <h2 class="chapter-title" id="news-title">${t('Latest news')}</h2>
        <div class="news-layout">
          <article class="spotlight">
            <a class="lead-story" href="${releaseURL}" hreflang="en" aria-labelledby="release-title">
              <div class="news-cover" aria-hidden="true">
                <img class="globe" src="${assetFor(releasePreview.image)}" width="1440" height="900" alt="" loading="lazy" decoding="async">
                <span class="cover-title">AdaEngine <b>1.2.0</b></span>
                <img class="news-preview robots" src="${releaseURL}media/spatial-inspector.jpg" width="2560" height="1392" alt="" loading="lazy" decoding="async">
                <img class="news-preview storm" src="${releaseURL}media/storm-pass.jpg" width="1440" height="810" alt="" loading="lazy" decoding="async">
              </div>
              <h3 id="release-title">${t(releasePreview.title)}</h3>
            </a>
            <p class="story-summary"><span>${t('AdaEngine now supports OpenXR and WebXR. See how we built')}</span>
              <a class="to-robots" href="${releaseURL}#spatial-adaui" hreflang="en">${t('health bars in 3D')}</a>
              <span>${t('and')}</span> <a class="to-storm" href="${releaseURL}#movie-maker" hreflang="en">${t('edited Storm Pass')}</a>
              <span>${t('in Ada Studio.')}</span></p>
            <span class="edition">${t(releasePreview.label)}</span>
          </article>
          <div class="news-list">
            ${latest}
            <a class="more-news" href="${hrefFor('/blog')}">${t('All news')}</a>
          </div>
        </div>
      </div>
    </section>
  `
}

export function renderShowcases(hrefFor: LinkBuilder, assetFor: LinkBuilder) {
  return `
    <section id="games" class="showcase" aria-labelledby="games-title">
      <div class="road">
        <button class="rover" id="rover" aria-label="${t('Make the rover jump')}" type="button">
          <svg viewBox="0 0 104 64" aria-hidden="true">
            <defs>
              <g id="tyre">
                <circle r="10.5" fill="#111215" stroke="#8599a5" stroke-dasharray="3.4 2.1" stroke-width="2.1"/>
                <circle r="7.5" fill="#293642" stroke="#738794" stroke-width="1.2"/>
                <path d="M0-6V6M-5-3 5 3M5-3-5 3" stroke="#738794" stroke-width="2.4"/>
                <circle r="3" fill="#f3a650"/>
              </g>
            </defs>
            <ellipse class="shade" cx="52" cy="61.4" rx="45" ry="2" fill="#43505a"/>
            <g class="spray" fill="#b9dae5">
              <circle cx="17" cy="60" r="2"/><circle cx="16" cy="60" r="1.5"/>
              <circle cx="83" cy="60" r="1.5"/><circle cx="82" cy="60" r="2"/>
            </g>
            <g class="chassis">
              <g class="suspension">
                <path d="m25 29-3-17" stroke="#bcc8cd" stroke-width="2"/><circle class="beacon" cx="22" cy="11" r="3" fill="#ff954a"/>
                <g class="dish">
                  <path d="M41 29V17" stroke="#768591" stroke-width="4"/>
                  <path d="M30 14Q46 27 52 6Z" fill="#bac5c9"/>
                  <path d="m41 13-3-7" stroke="#dae2e6" stroke-width="2"/>
                </g>
                <path d="M49 32V22h17v10" fill="#4a5967"/>
                <rect x="46" y="12" width="27" height="17" rx="6" fill="#dde6e6"/>
                <rect x="52" y="14" width="20" height="13" rx="4" fill="#131b22"/>
                <path class="eyes" d="M58 19v3m9-3v3" stroke="#73ebfc" stroke-width="2.8" stroke-linecap="round"/>
                <rect x="12" y="27" width="79" height="16" rx="5" fill="#e7631c"/>
                <path d="M13 30h76v5H13Z" fill="#ff9a42"/>
                <path d="M20 30h10m4 0h8M70 31h9" stroke="#ffc376" stroke-width="3"/>
                <rect x="8" y="32" width="6" height="6" rx="2" fill="#ff4f38"/>
                <rect x="85" y="30" width="7" height="7" rx="2" fill="#fff5c3"/>
                <path d="M17 40h69l-4 9H20Z" fill="#46525c"/>
              </g>
              <g transform="translate(23 50)"><use class="wheel" href="#tyre"/></g>
              <g transform="translate(51 50)"><use class="wheel" href="#tyre"/></g>
              <g transform="translate(79 50)"><use class="wheel" href="#tyre"/></g>
            </g>
          </svg>
        </button>
      </div>
      <div class="wrap showcase-heading">
        <h2 id="games-title" lang="en">Showcases</h2>
        <div class="arrows">
          <button type="button" id="prev" class="icon" aria-label="${t('Previous game')}"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
          <button type="button" id="next" class="icon" aria-label="${t('Next game')}"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
        </div>
      </div>
      <div class="gallery" id="gallery" role="group" aria-labelledby="games-title">
        <button type="button" class="shot" data-game="medival" data-place="center" aria-haspopup="dialog">
          <img src="${assetFor('showcases/home/medival.png')}" width="1024" height="700" alt="${t('A walled settlement around an altar in a green valley')}" loading="lazy" decoding="async">
          <span class="neighbor">Medival God</span>
          <span class="enlarge"><svg aria-hidden="true"><use href="#expand"/></svg></span>
        </button>
        <button type="button" class="shot" data-game="zerg" data-place="next">
          <img src="${assetFor('showcases/home/zerg.jpg')}" width="1920" height="1080" alt="${t('The Conductor in front of the foundry furnace')}" loading="lazy" decoding="async">
          <span class="neighbor">Zerg Rush</span>
          <span class="enlarge"><svg aria-hidden="true"><use href="#expand"/></svg></span>
        </button>
        <button type="button" class="shot" data-game="norma" data-place="prev">
          <img src="${assetFor('showcases/home/norma.png')}" width="1280" height="720" alt="${t('An operator faces targets at Range 06')}" loading="lazy" decoding="async">
          <span class="neighbor">Норма потерь</span>
          <span class="enlarge"><svg aria-hidden="true"><use href="#expand"/></svg></span>
        </button>
        <div class="game-info">
          <div class="game-copy" aria-live="polite" aria-atomic="true">
            <h3 id="game-title">Medival God</h3>
            <p id="description">${t('Build walls and defend the altar against a siege.')}</p>
          </div>
          <div class="game-actions">
            <button class="watch" id="excerpt" type="button" aria-haspopup="dialog">
              <span class="reel"><svg aria-hidden="true"><use href="#play"/></svg></span>
              <span id="clip-label">${t('Card reveal')}</span>
            </button>
            <a hidden class="plain route" id="play-zerg" href="${hrefFor('/demos/zerg-rush')}" aria-label="${t('Play Zerg Rush')}">
              <span>${t('Play')}</span><svg aria-hidden="true"><use href="#arrow"/></svg>
            </a>
          </div>
        </div>
      </div>
    </section>
  `
}

export function renderExamples(hrefFor: LinkBuilder, assetFor: LinkBuilder) {
  return `
    <section class="chapter" id="features" aria-labelledby="features-title">
      <div class="wrap">
        <div class="chapter-title">
          <h2 id="features-title">${t('Engine features')}</h2>
          <a class="plain route" href="${hrefFor('/demos')}"><span>${t('All examples')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
        </div>
        <div class="examples">
          <div class="topics" role="tablist" aria-labelledby="features-title" aria-orientation="vertical">
            <button type="button" role="tab" id="light-tab" aria-controls="light-panel" aria-selected="true"><span>${t('3D and lighting')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
            <button type="button" role="tab" id="sprites-tab" aria-controls="sprites-panel" aria-selected="false" tabindex="-1"><span>${t('2D sprites')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
            <button type="button" role="tab" id="map-tab" aria-controls="map-panel" aria-selected="false" tabindex="-1"><span>${t('Tilemaps')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
            <button type="button" role="tab" id="physics-tab" aria-controls="physics-panel" aria-selected="false" tabindex="-1"><span>${t('Physics')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
            <button type="button" role="tab" id="ui-tab" aria-controls="ui-panel" aria-selected="false" tabindex="-1"><span>${t('User interfaces')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
            <button type="button" role="tab" id="script-tab" aria-controls="script-panel" aria-selected="false" tabindex="-1"><span>${t('Swift and AdaScript')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
          </div>
          <div class="example" role="tabpanel" id="light-panel" aria-labelledby="light-tab">
            <div class="sample comparison">
              <img width="1942" height="1256" src="${assetFor('showcases/home/sponza-flying-light.png')}" alt="${t('A stone gallery in Sponza. On the right, light from an extra source bounces off the floor and vaults.')}" loading="lazy" decoding="async">
              <img class="before" width="1942" height="1256" src="${assetFor('showcases/home/sponza-still.png')}" alt="" loading="lazy" decoding="async">
              <span class="compare-name left">${t('13 lights')}</span>
              <span class="compare-name right">${t('14 lights')}</span>
              <div class="divider" aria-hidden="true"><span><svg viewBox="0 0 24 24"><path d="m8 7-5 5 5 5m8-10 5 5-5 5"/></svg></span></div>
              <input id="compare" type="range" min="0" max="100" value="44" aria-label="${t('Compare lighting in the Sponza gallery')}">
            </div>
            <div class="explanation">
              <p>${t('Both views of Sponza use path tracing. Drag the divider to see how one more light changes the far doorway.')}</p>
              <a class="route plain" href="https://github.com/AdaEngine/AdaExamples/tree/main/Examples/Technical/Sponza#lighting-and-path-tracing" hreflang="en"><span>${t('Sponza demo code')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
            </div>
          </div>
          <div class="example" role="tabpanel" id="sprites-panel" aria-labelledby="sprites-tab" hidden>
            <video class="sample" width="640" height="506" controls muted playsinline preload="none" data-poster="${assetFor('showcases/adaengine-1-0-0/sprite-rendering.png')}" src="${assetFor('showcases/adaengine-1-0-0/sprite-rendering.mp4')}" aria-label="${t('Rendering sprites in AdaEngine')}"></video>
            <div class="explanation">
              <p>${t('The engine draws sprites in layers. In the demo, hold the left mouse button to add more bouncing bunnies.')}</p>
              <a class="route plain" href="${hrefFor('/demos/bunnies-stress-example')}"><span>${t('Bunny stress test')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
            </div>
          </div>
          <div class="example" role="tabpanel" id="map-panel" aria-labelledby="map-tab" hidden>
            <div class="sample level">
              <img id="tile-editor" width="3456" height="2168" src="${assetFor('showcases/adaengine-1-0-0/tilemap-editor.png')}" alt="${t('Walls and floor of Medieval Arena in the tile editor')}" loading="lazy" decoding="async">
              <img id="tile-game" width="1920" height="1344" src="${assetFor('showcases/adaengine-1-0-0/medieval-arena.png')}" alt="${t('A knight inside the arena in the running game')}" loading="lazy" decoding="async" aria-hidden="true">
              <button type="button" class="map-switch">${t('Show in game')}</button>
            </div>
            <div class="explanation">
              <p>${t('Compare the arena tiles in the editor and in the game. Open the LDtk demo and move the camera with WASD.')}</p>
              <a class="route plain" href="${hrefFor('/demos/ldtk-tilemap-example')}"><span>${t('LDtk map demo')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
            </div>
          </div>
          <div class="example" role="tabpanel" id="physics-panel" aria-labelledby="physics-tab" hidden>
            <video class="sample" width="1280" height="1104" controls muted playsinline preload="none" data-poster="${assetFor('showcases/adaengine-1-0-0/physics-3d.png')}" src="${assetFor('showcases/adaengine-1-0-0/physics-3d.mp4')}" aria-label="${t('Balls and cubes colliding on a 3D platform')}"></video>
            <div class="explanation">
              <p>${t('Box2D and Box3D handle motion and collisions. In the sample, one system sends a collision event and another receives it.')}</p>
              <a class="route plain" href="${hrefFor('/demos/simple-collide-event-example')}"><span>${t('Collision event code')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
            </div>
          </div>
          <div class="example" role="tabpanel" id="ui-panel" aria-labelledby="ui-tab" hidden>
            <video class="sample" width="640" height="360" controls muted playsinline preload="none" data-poster="${assetFor('showcases/adaengine-1-0-0/adaui-kanban.png')}" src="${assetFor('showcases/adaengine-1-0-0/adaui-kanban.mp4')}" aria-label="${t('Moving cards between columns with AdaUI')}"></video>
            <div class="explanation">
              <p>${t('Use AdaUI for a health bar or a task board. Open the demo and click the arrow on a card to move it to the next column.')}</p>
              <a class="route plain" href="${hrefFor('/demos/kanban-board-example')}"><span>${t('Kanban board demo')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
            </div>
          </div>
          <div class="example" role="tabpanel" id="script-panel" aria-labelledby="script-tab" hidden>
            <video class="sample" width="640" height="360" controls muted playsinline preload="none" data-poster="${assetFor('showcases/home/adascript.jpg')}" src="${assetFor('showcases/home/adascript.mp4')}" aria-label="${t('AdaScript code next to a running game')}"></video>
            <div class="explanation">
              <p>${t('Write character behavior in Swift or use AdaScript inside the editor. In this example a player component handles movement.')}</p>
              <a class="route plain" href="${hrefFor('/demos/scriptable-component-example')}"><span>${t('Player controls in Swift')}</span><svg aria-hidden="true"><use href="#arrow"/></svg></a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `
}
