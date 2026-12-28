import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {projectRoutePath, type PathProjectionInput} from '../lib/routePath';
import {colors} from '../theme/tokens';

/**
 * AR 길안내: 화면 바닥에 실제 경로(보행로)를 길 모양대로 그린다. 모퉁이를 가로지르는 방향 화살표 대신 쓴다.
 * 모양(색·굵기·화살표)은 디자인 시안이 정해지면 바꾼다 — 좌표 계산은 lib/routePath.ts.
 */
export function RoutePathLine(props: PathProjectionInput) {
  const {points, here, azimuth, fovDeg, viewport, pitchDeg} = props;
  const d = useMemo(() => {
    const lines = projectRoutePath({points, here, azimuth, fovDeg, viewport, pitchDeg});
    return lines.map(l => `M${l.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`).join(' ');
  }, [points, here, azimuth, fovDeg, viewport, pitchDeg]);
  if (!d) {
    return null;
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={viewport.width} height={viewport.height}>
        <Path d={d} stroke="#fff" strokeOpacity={0.85} strokeWidth={22} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={d} stroke={colors.accent} strokeOpacity={0.8} strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
