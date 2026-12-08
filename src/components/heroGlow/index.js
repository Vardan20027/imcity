import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
import { COLORS } from '../../assets/rootStyles';

// Soft orange / pink / blue glow behind the avatar or logo, as in the Figma
// hero (profile 4508:48103, business 4080:21382, owner info 4624:38055).
// Coordinates are in a 360 x 210 box that scales to fill the parent. Each
// ellipse fades to transparent inside the box, so the glow has no hard edge.
const BLOBS = [
  { id: 'glowTop', color: COLORS.primary, opacity: 0.55, cx: 180, cy: 76, rx: 125, ry: 76 },
  { id: 'glowLeft', color: COLORS.pink, opacity: 0.5, cx: 96, cy: 140, rx: 100, ry: 70 },
  { id: 'glowRight', color: '#5B8DEF', opacity: 0.45, cx: 272, cy: 145, rx: 100, ry: 65 },
];

const HeroGlow = ({ style }) => (
  <Svg
    style={[StyleSheet.absoluteFill, style]}
    viewBox="0 0 360 210"
    preserveAspectRatio="xMidYMid slice"
    pointerEvents="none"
  >
    <Defs>
      {BLOBS.map(blob => (
        <RadialGradient
          key={blob.id}
          id={blob.id}
          cx={blob.cx}
          cy={blob.cy}
          rx={blob.rx}
          ry={blob.ry}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0" stopColor={blob.color} stopOpacity={blob.opacity} />
          <Stop offset="0.5" stopColor={blob.color} stopOpacity={blob.opacity * 0.45} />
          <Stop offset="1" stopColor={blob.color} stopOpacity={0} />
        </RadialGradient>
      ))}
    </Defs>
    {BLOBS.map(blob => (
      <Ellipse
        key={blob.id}
        cx={blob.cx}
        cy={blob.cy}
        rx={blob.rx}
        ry={blob.ry}
        fill={`url(#${blob.id})`}
      />
    ))}
  </Svg>
);

export default HeroGlow;
