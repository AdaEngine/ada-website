import React from 'react';
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export const shaderGraphFormat = { width: 1200, height: 680, fps: 30, durationInFrames: 240 };

const blue = '#89a7ff';
const mint = '#85daca';
const light = '#f4f4f2';
const muted = '#b6bdd0';
const mono = 'ui-monospace, Consolas, monospace';
const easing = Easing.inOut(Easing.cubic);
const positions = { position: 'absolute' };
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

function Wire({ from, to, color = blue, progress = 1, signal }) {
  const [x, y] = from;
  const [endX, endY] = to;
  const bend = (x + endX) / 2;
  const path = `M ${x} ${y} C ${bend} ${y}, ${bend} ${endY}, ${endX} ${endY}`;
  return <>
    <path d={path} fill="none" stroke={color} strokeWidth="5" opacity=".22" />
    <path d={path} pathLength="1" fill="none" stroke={color} strokeWidth="4"
      strokeDasharray="1" strokeDashoffset={1 - progress} />
    {signal !== undefined && <path d={path} pathLength="1" fill="none" stroke="#edf4ff"
      strokeWidth="8" strokeLinecap="round" strokeDasharray=".075 1.15" strokeDashoffset={-signal} />}
    <circle cx={x} cy={y} r="7" fill={color} />
    <circle cx={endX} cy={endY} r="7" fill={color} />
  </>;
}

function Node({ x, y, width, title, tint, children }) {
  return <div style={{ ...positions, left: x, top: y, width, background: '#171c26',
    border: '2px solid #414a5e', borderRadius: 12, boxShadow: '0 20px 50px #030607a0' }}>
    <div style={{ padding: '15px 20px', fontSize: 36, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap',
      borderBottom: '2px solid #39465e', borderRadius: '10px 10px 0 0',
      background: '#22314e', color: tint }}>{title}</div>
    {children}
  </div>;
}

function ValueRow({ label, value, fill }) {
  return <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    height: 58, padding: '0 20px', fontSize: 31, overflow: 'hidden' }}>
    {fill !== undefined && <div style={{ ...positions, inset: 'auto auto 0 0', width: `${fill * 100}%`,
      height: 4, background: mint }} />}
    <span style={{ color: muted }}>{label}</span>
    <span style={{ fontFamily: mono }}>{value}</span>
  </div>;
}

function MaterialSphere({ roughness }) {
  const shine = Math.round(32 + roughness * 29);
  return <div style={{ position: 'relative', margin: '12px auto 22px', width: 132, height: 132, borderRadius: '50%',
    background: `radial-gradient(circle at 34% 26%, rgba(251,252,255,${.88 - roughness * .68}) 0%, transparent ${shine}%),
      radial-gradient(circle at 32% 30%, #cbd9ff, #667dbd 44%, #263354 72%, #141e38 88%, #536690 100%)`,
    boxShadow: '12px 18px 22px #080c18bf' }} />;
}

function ShaderAuthoring({ time }) {
  const travel = interpolate(time, [0, 3.9], [0, 1], { ...clamp, easing });
  const factor = interpolate(time, [.2, 1.3, 2.45, 3.85], [.16, .79, .29, .72], { ...clamp, easing });
  const roughness = .16 + factor * (.82 - .16);
  const links = interpolate(time, [.5, 1.1], [0, 1], clamp);
  return <>
    <Interactive.Div name="Shader Graph label" style={{ ...positions, top: 38, left: 52, color: blue,
      font: `600 31px ${mono}`, letterSpacing: '.08em' }}>SHADER GRAPH</Interactive.Div>
    <div style={{ ...positions, inset: 0, transformOrigin: '52% 47%',
      transform: `perspective(1250px) translateX(${-36 + travel * 30}px) translateY(${12 + travel * 7}px)
        rotateX(${17 - travel * 12}deg) rotateY(${-14 + travel * 9}deg)
        rotateZ(${-16 + travel * 12}deg) scale(${1.21 - travel * .29})` }}>
      <Node x={68} y={321} width={242} title="Float" tint={mint}>
        <ValueRow label="Factor" value={factor.toFixed(2)} fill={factor} />
      </Node>
      <Node x={416} y={169} width={337} title="Lerp" tint={blue}>
        <ValueRow label="Result" value={roughness.toFixed(2)} />
        <div style={{ borderTop: '1px solid #39465e' }}>
          <ValueRow label="A" value="0.16" />
          <ValueRow label="B" value="0.82" />
          <ValueRow label="Factor" value={factor.toFixed(2)} fill={factor} />
        </div>
      </Node>
      <Node x={850} y={190} width={280} title="PBR Surface" tint={light}>
        <ValueRow label="Roughness" value={roughness.toFixed(2)} />
        <MaterialSphere roughness={roughness} />
      </Node>
      <svg viewBox="0 0 1200 680" width="1200" height="680" aria-hidden="true"
        style={{ ...positions, inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
        <Wire from={[310, 427]} to={[416, 449]} color={mint} progress={links} />
        <Wire from={[753, 275]} to={[850, 296]} progress={links}
          signal={time > .6 ? (time - .6) % 1.15 : undefined} />
      </svg>
    </div>
  </>;
}

function IrNode({ x, y, text, tone = blue, width = 218 }) {
  return <div style={{ ...positions, left: x, top: y, width, height: 68, display: 'grid', placeItems: 'center',
    boxSizing: 'border-box', border: '2px solid #3b4965', borderRadius: 9, background: '#1d283c',
    color: tone, font: `600 29px ${mono}` }}>{text}</div>;
}

function ShaderCompiler({ time }) {
  const draw = interpolate(time, [4.1, 5.35], [0, 1], { ...clamp, easing });
  const emit = interpolate(time, [5.45, 6.55], [0, 1], { ...clamp, easing });
  return <>
    <Interactive.Div name="Shader IR label" style={{ ...positions, top: 38, left: 52, color: blue,
      font: `600 31px ${mono}`, letterSpacing: '.08em' }}>SHADER IR</Interactive.Div>
    <div style={{ ...positions, top: 110, left: 341, width: 444, height: 443, border: '2px solid #344561',
      borderRadius: 17, background: '#131b2b' }}>
      <div style={{ ...positions, top: 21, left: 28, color: muted, fontSize: 32, fontWeight: 700 }}>Validated by SAGA</div>
    </div>
    <IrNode x={56} y={302} width={224} text="WGSL / WESL" />
    <IrNode x={420} y={193} width={285} text="Load factor" tone={mint} />
    <IrNode x={420} y={301} width={285} text="Mix" />
    <IrNode x={420} y={409} width={285} text="Store roughness" />
    <IrNode x={913} y={182} width={202} text="Metal" />
    <IrNode x={913} y={302} width={202} text="Vulkan" />
    <IrNode x={913} y={422} width={202} text="WebGPU" />
    <svg viewBox="0 0 1200 680" width="1200" height="680" aria-hidden="true"
      style={{ ...positions, inset: 0, pointerEvents: 'none' }}>
      <Wire from={[280, 336]} to={[341, 336]} progress={draw} />
      <Wire from={[562, 261]} to={[562, 301]} color={mint} progress={draw} />
      <Wire from={[562, 369]} to={[562, 409]} color={mint} progress={draw} />
      <Wire from={[785, 336]} to={[913, 216]} progress={emit} />
      <Wire from={[785, 336]} to={[913, 336]} progress={emit} />
      <Wire from={[785, 336]} to={[913, 456]} progress={emit} />
    </svg>
  </>;
}

export function ShaderGraphMotion() {
  const { fps } = useVideoConfig();
  const time = useCurrentFrame() / fps;
  const compiler = interpolate(time, [3.75, 4.38, 7.45, 7.99], [0, 1, 1, 0], { ...clamp, easing });
  const graphTime = time >= 7.45 ? 0 : time;
  return <AbsoluteFill style={{
    color: light, fontFamily: 'Arial, Helvetica, sans-serif', overflow: 'hidden',
    backgroundColor: '#10141e',
    backgroundImage: 'radial-gradient(ellipse at 56% 36%, #233450, transparent 74%), radial-gradient(circle, #53648055 1px, transparent 1.7px)',
    backgroundSize: 'auto, 28px 28px',
  }}>
    <Interactive.Div name="Material graph and preview" style={{ ...positions, inset: 0, opacity: 1 - compiler }}>
      <ShaderAuthoring time={graphTime} />
    </Interactive.Div>
    <Interactive.Div name="SAGA IR and backends" style={{ ...positions, inset: 0, opacity: compiler }}>
      <ShaderCompiler time={time} />
    </Interactive.Div>
  </AbsoluteFill>;
}

