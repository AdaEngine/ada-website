import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Player } from '@remotion/player';
import { CaptureMotion, LightComparison, motionFormat } from './motion.jsx';
import { groups, highlights, releaseLinks } from './content.js';
import './style.css';

const media = name => '/media/' + name + '.webp';

function MotionTile({ item }) {
  const player = useRef(null);
  const [playing, setPlaying] = useState(false);
  const component = item.motion === 'light' ? LightComparison : CaptureMotion;
  const action = playing ? 'Pause' : 'Play preview';

  function toggle() {
    if (playing) player.current.pause();
    else player.current.play();
    setPlaying(!playing);
  }

  return <div className="card-media motion" role="group" aria-label={item.alt}>
    <Player ref={player} component={component} inputProps={{ image: item.image, secondImage: item.secondImage }}
      compositionWidth={motionFormat.width} compositionHeight={motionFormat.height}
      fps={motionFormat.fps} durationInFrames={motionFormat.durationInFrames}
      loop controls={false} clickToPlay={false} doubleClickToFullscreen={false}
      style={{ width: '100%', height: '100%' }} />
    <button className="play" type="button" onClick={toggle} data-playing={playing} aria-label={action + ' · ' + item.title}>
      <span className={playing ? 'pause-icon' : 'play-icon'} aria-hidden="true" />
      {action}
    </button>
  </div>;
}

function ShaderDiagram() {
  return <div className="shader-diagram" aria-label="WESL is compiled to shader IR, then translated for Metal, Vulkan, or WebGPU" role="img">
    <span>WESL</span><i aria-hidden="true" /><strong>Shader IR</strong><i aria-hidden="true" />
    <div><span>Metal</span><span>Vulkan</span><span>WebGPU</span></div>
  </div>;
}

function Tile({ item }) {
  return <article id={item.id} className="tile" style={{ '--span': item.span || 4 }}>
    {item.motion ? <MotionTile item={item} /> : item.image && <TileImage item={item} />}
    {item.diagram && <ShaderDiagram />}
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
        <a className="brand" href="#start"><img width="28" height="22" src="/media/ada.svg" alt="" /> AdaEngine</a>
        <span className="draft">Local release draft</span>
      </div>
    </header>
    <main id="start">
      <section className="hero">
        <div className="hero-image" />
        <div className="hero-copy">
          <p className="eyebrow">ADAENGINE + ADA STUDIO</p>
          <h1>AdaEngine <span>1.1.0</span></h1>
          <p className="hero-text">Build 3D worlds, animate characters, and run projects in the browser.</p>
          <a className="primary" href="#highlights">Explore the release <span aria-hidden="true">↓</span></a>
        </div>
      </section>
      <nav className="jump page-width" aria-label="Release sections">
        <a href="#highlights">Highlights</a><a href="#rendering">Rendering</a><a href="#studio">Studio</a><a href="#ecosystem">Platforms and services</a>
      </nav>
      <div className="page-width">
        <section id="highlights" aria-labelledby="highlights-title">
          <h2 id="highlights-title">Release highlights</h2>
          <div className="tiles">{highlights.map(item => <Tile key={item.title} item={item} />)}</div>
        </section>
        {groups.map(group => <section key={group.id} id={group.id} aria-labelledby={group.id + '-title'}>
          <h2 id={group.id + '-title'}>{group.title}</h2>
          <div className="tiles">{group.items.map(item => <Tile key={item.title} item={item} />)}</div>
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
