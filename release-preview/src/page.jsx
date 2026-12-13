import React, { lazy, Suspense, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Player } from '@remotion/player';
import { CaptureMotion, RecordedMotion, motionFormat } from './motion.jsx';
import { ShaderGraphMotion, shaderGraphFormat } from './shader-graph-motion.jsx';
import { AgentModeMotion, agentMotionFormat } from './agent-mode-motion.jsx';
import { groups, highlights, releaseLinks } from './content.js';
import { AdaScriptTilePreview } from './adascript-code.jsx';
import { isLocalDraft, mediaPath, releaseBase } from './site-paths.js';
import './style.css';

const ReleaseHeroArt = lazy(() => import('./release-hero-art.jsx').catch(() => ({ default: () => null })));

const media = name => mediaPath(name + '.webp');

const animations = {
  'agent-mode': { component: AgentModeMotion, format: agentMotionFormat },
  'shader-ir': { component: ShaderGraphMotion, format: shaderGraphFormat },
};
const defaultAnimation = { component: CaptureMotion, format: motionFormat };
const hordeMotion = {
  title: 'Horde Survival',
  alt: 'Horde Survival gameplay switches from the player camera to the full arena with 60,000 enemies visible.',
  recording: { name: 'horde-survival-60000-v1', width: 1280, height: 720, fps: 30, durationInFrames: 240 },
};

function MotionTile({ item }) {
  const player = useRef(null);
  const [playing, setPlaying] = useState(false);
  const { component, format } = item.recording
    ? { component: RecordedMotion, format: { ...motionFormat, ...item.recording } }
    : animations[item.motion] ?? defaultAnimation;
  const action = playing ? 'Pause' : 'Play preview';

  function toggle() {
    if (playing) player.current.pause();
    else player.current.play();
    setPlaying(!playing);
  }

  return <div className="card-media motion" role="group" aria-label={item.alt}>
    <Player ref={player} component={component} inputProps={{ image: item.image, secondImage: item.secondImage, recording: item.recording?.name, releaseBase }}
      compositionWidth={format.width} compositionHeight={format.height}
      fps={format.fps} durationInFrames={format.durationInFrames}
      loop controls={false} clickToPlay={false} doubleClickToFullscreen={false}
      style={{ width: '100%', height: '100%' }} />
    <button className="play" type="button" onClick={toggle} data-playing={playing} aria-label={action + ' · ' + item.title}>
      <span className={playing ? 'pause-icon' : 'play-icon'} aria-hidden="true" />
      {action}
    </button>
  </div>;
}

function ComparisonTile({ comparison, label }) {
  const [split, setSplit] = useState(50);
  const { before, after, beforeLabel, afterLabel } = comparison;

  return <div className="card-media comparison-media">
    <div className="comparison-frame" style={{ '--split': split + '%' }}>
      <img src={media(after)} alt="" />
      <img className="comparison-before" src={media(before)} alt="" />
      <span className="comparison-label comparison-label-before" aria-hidden="true">{beforeLabel}</span>
      <span className="comparison-label comparison-label-after" aria-hidden="true">{afterLabel}</span>
      <span className="comparison-divider" aria-hidden="true" />
      <span className="comparison-handle" aria-hidden="true">‹ ›</span>
      <input className="comparison-range" type="range" min="0" max="100" value={split}
        aria-label={label} aria-valuetext={split + '% ' + beforeLabel + ', ' + (100 - split) + '% ' + afterLabel}
        onChange={event => setSplit(event.currentTarget.valueAsNumber)} />
    </div>
  </div>;
}

function Tile({ item }) {
  return <article id={item.id} className="tile" style={{ '--span': item.span || 4 }}>
    {item.comparison && <ComparisonTile comparison={item.comparison} label={item.alt} />}
    {item.motion || item.recording ? <MotionTile item={item} /> : item.image && <TileImage item={item} />}
    {item.id === 'adascript' && <AdaScriptTilePreview />}
    <div className="tile-copy">
      {item.label && <p className="tile-label">{item.label}</p>}
      <h3>{item.title}</h3>
      <p>{item.text}</p>
      <div className="tile-links">
        <a href={item.link} aria-label={'Read more · ' + item.title}>Read more <span aria-hidden="true">↗</span></a>
        {item.capture && <a href={media(item.secondImage)} target="_blank" rel="noreferrer" aria-label={'View Studio screenshot · ' + item.title}>View Studio screenshot <span aria-hidden="true">↗</span></a>}
        {item.secondary && <a href={item.secondary.url}>{item.secondary.label} <span aria-hidden="true">↗</span></a>}
      </div>
    </div>
  </article>;
}

function TileImage({ item }) {
  const image = <img src={media(item.image)} alt={item.alt} loading="lazy" decoding="async" />;
  return item.imageLink
    ? <a className="card-media" href={media(item.image)} target="_blank" rel="noreferrer" aria-label={'View image · ' + item.title}>{image}</a>
    : <div className="card-media">{image}</div>;
}

function ReleasePage() {
  return <>
    <header className="top">
      <div className="top-wrap">
        <a className="brand" href={isLocalDraft ? '#start' : '/'}><img width="28" height="22" src={mediaPath('ada.svg')} alt="" /> AdaEngine</a>
        {isLocalDraft && <span className="draft">Local release draft</span>}
      </div>
    </header>
    <main id="start">
      <section className="hero">
        <div className="hero-layout page-width">
          <div className="hero-copy">
            <p className="eyebrow">ADAENGINE + ADA STUDIO · <time dateTime="2026-12-13">13/12/2026</time></p>
            <h1>AdaEngine <span>1.1.0</span></h1>
            <p className="hero-text">Build 3D worlds, animate characters, and run projects in the browser.</p>
            <div className="hero-actions">
              <a className="primary hero-download" href={isLocalDraft ? 'https://adaengine.org/download/' : '/download/'}>Download <span aria-hidden="true">↓</span></a>
              <a className="hero-explore" href="#highlights">Explore the release <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <div className="hero-visual">
            <Suspense fallback={null}><ReleaseHeroArt /></Suspense>
          </div>
        </div>
      </section>
      <nav className="jump page-width" aria-label="Release sections">
        <a href="#highlights">Highlights</a><a href="#rendering">Rendering</a><a href="#studio">Studio</a><a href="#gameplay">Gameplay and 2D</a><a href="#ecosystem">Platforms and services</a>
      </nav>
      <div className="page-width">
        <section id="highlights" aria-labelledby="highlights-title">
          <h2 id="highlights-title">Release highlights</h2>
          <div className="tiles">{highlights.map(item => <Tile key={item.title} item={item} />)}</div>
        </section>
        {groups.map(group => <section key={group.id} id={group.id} aria-labelledby={group.id + '-title'}>
          <h2 id={group.id + '-title'}>{group.title}</h2>
          <div className="tiles">
            {group.id === 'gameplay' && <aside className="tile performance-callout" aria-labelledby="sprite-performance-title">
              <div className="tile-copy">
                <h3 id="sprite-performance-title">Faster sprite batching</h3>
                <p>AdaEngine groups compatible sprites into ordered runs, reducing the CPU work needed to prepare each sprite while preserving draw order.</p>
                <p>Horde Survival averaged <strong>60 FPS with all 60,000 enemies visible</strong> in an eight-second overview run at 1280 × 720 using Chromium and WebGPU on an Apple silicon Mac.</p>
                <div className="tile-links">
                  <a href={isLocalDraft ? 'https://adaengine.org/demos/horde-survival/' : '/demos/horde-survival/'}>Play Horde Survival <span aria-hidden="true">↗</span></a>
                </div>
              </div>
              <MotionTile item={hordeMotion} />
            </aside>}
            {group.items.map(item => <Tile key={item.title} item={item} />)}
          </div>
        </section>)}
        <footer className="release-footer">
          <h2>Upgrading an existing project</h2>
          <p>Port custom shaders from the legacy Metal or GLSL pipeline to WESL. Check the pinned toolchain for your platform before building from source.</p>
          <div className="tile-links">{releaseLinks.map(link => <a key={link.label} href={link.url}>{link.label} <span aria-hidden="true">↗</span></a>)}</div>
        </footer>
      </div>
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<ReleasePage />);
