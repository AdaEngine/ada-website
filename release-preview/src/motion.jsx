import React from 'react';
import { AbsoluteFill, Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

export const motionFormat = { width: 1200, height: 680, fps: 30, durationInFrames: 150 };

function ImageLayer({ name, style }) {
  return <Img alt="" src={staticFile('media/' + name + '.webp')} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', ...style }} />;
}

export function CaptureMotion({ image, secondImage }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: '#171e2a', overflow: 'hidden' }}>
      <Interactive.Div name="Scene capture" style={{ width: '100%', height: '100%',
        scale: interpolate(frame, [0, (durationInFrames - 1) / 2, durationInFrames - 1], [1, 1.075, 1], {
          easing: Easing.inOut(Easing.sin),
        }),
      }}>
        <ImageLayer name={image} />
      </Interactive.Div>
      <Interactive.Div name="Second capture" style={{
        position: 'absolute', inset: 0,
        opacity: interpolate(frame, [0, durationInFrames * 0.32, durationInFrames * 0.44, durationInFrames * 0.8, durationInFrames - 1], [0, 0, 1, 1, 0], {
          easing: Easing.inOut(Easing.sin),
        }),
      }}>
        <ImageLayer name={secondImage} />
      </Interactive.Div>
    </AbsoluteFill>
  );
}

const labelStyle = { position: 'absolute', top: 28, padding: '9px 16px', background: '#101218e8', border: '1px solid #ffffff59', borderRadius: 9, color: '#fff', font: '700 23px system-ui' };

export function LightComparison() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const last = durationInFrames - 1;
  const split = interpolate(frame, [0, last * 0.3, last * 0.68, last], [50, 79, 21, 50], { easing: Easing.inOut(Easing.sin) });

  return (
    <AbsoluteFill style={{ backgroundColor: '#101218', overflow: 'hidden' }}>
      <Interactive.Div name="Dynamic GI on" style={{ position: 'absolute', inset: 0 }}>
        <ImageLayer name="gi-on" />
      </Interactive.Div>
      <Interactive.Div name="Dynamic GI off" style={{ position: 'absolute', inset: 0, clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}>
        <ImageLayer name="gi-off" />
      </Interactive.Div>
      <div style={{ position: 'absolute', insetBlock: 0, left: split + '%', width: 3, backgroundColor: '#d9eeff' }} />
      <Interactive.Div name="Before label" style={{ ...labelStyle, left: 28 }}>GI выключено</Interactive.Div>
      <Interactive.Div name="After label" style={{ ...labelStyle, right: 28 }}>Dynamic GI</Interactive.Div>
    </AbsoluteFill>
  );
}
