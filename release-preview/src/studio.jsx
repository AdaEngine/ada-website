import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { CaptureMotion, LightComparison } from './motion.jsx';
import { ShaderGraphMotion, shaderGraphFormat } from './shader-graph-motion.jsx';
import { AgentModeMotion, agentMotionFormat } from './agent-mode-motion.jsx';

registerRoot(function ReleaseCompositions() {
  return <>
    <Composition id="Terrain" component={CaptureMotion} width={1200} height={680} fps={30} durationInFrames={150} defaultProps={{ image: 'terrain', secondImage: 'studio-terrain' }} />
    <Composition id="DynamicGI" component={LightComparison} width={1200} height={680} fps={30} durationInFrames={150} />
    <Composition id="Animation" component={CaptureMotion} width={1200} height={680} fps={30} durationInFrames={150} defaultProps={{ image: 'studio-animation', secondImage: 'studio-keys' }} />
    <Composition id="ShaderGraphIR" component={ShaderGraphMotion} {...shaderGraphFormat} />
    <Composition id="AgentMode" component={AgentModeMotion} {...agentMotionFormat} />
  </>;
});
