import React from 'react';
import { AbsoluteFill, Html5Video } from 'remotion';
import { releaseMotionAsset } from './motion.jsx';

export const agentMotionFormat = { width: 1190, height: 628, fps: 30, durationInFrames: 306 };

export function AgentModeMotion({ releaseBase }) {
  return <AbsoluteFill style={{ backgroundColor: '#17181c' }}>
    <Html5Video src={releaseMotionAsset('agent-mode.mp4', releaseBase)} muted
      style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
  </AbsoluteFill>;
}
