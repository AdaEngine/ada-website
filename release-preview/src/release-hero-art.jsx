import React, { useEffect, useRef, useState } from 'react';
import { mountReleaseScene } from './release-hero-scene.js';

const motionPreference = '(prefers-reduced-motion: reduce)';

export default function ReleaseHeroArt() {
  const canvas = useRef(null);
  const scene = useRef(null);
  const [visible, setVisible] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(() => !window.matchMedia(motionPreference).matches);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const renderer = mountReleaseScene(canvas.current, {
      onReady: () => setReady(true),
      onUnavailable: () => setReady(false),
    });
    scene.current = renderer;

    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(canvas.current);
    const preference = window.matchMedia(motionPreference);
    const onPreferenceChange = event => setMotionEnabled(!event.matches);
    preference.addEventListener('change', onPreferenceChange);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', onPreferenceChange);
      renderer.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready && visible && motionEnabled) scene.current?.play();
    else scene.current?.pause();
  }, [ready, visible, motionEnabled]);

  return <div className="hero-art">
    <canvas className="hero-canvas" ref={canvas} data-ready={ready} aria-hidden="true" />
  </div>;
}
