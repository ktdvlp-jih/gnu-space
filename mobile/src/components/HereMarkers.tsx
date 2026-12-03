import React from 'react';
import {StyleSheet, View} from 'react-native';
import {NaverMapMarkerOverlay} from '@mj-studio/react-native-naver-map';
import Svg, {Path} from 'react-native-svg';

interface Props {
  latitude: number;
  longitude: number;
  /** 바라보는 방향(0~360, 북쪽 기준). 없으면 부채꼴 없이 점만 */
  heading?: number | null;
  /** 점 크기(px) — 미니맵은 작게 */
  size?: number;
}

/**
 * 네이버 지도 위 현재 위치: 파란 점 + (방향을 알면) 시야 부채꼴. 지도는 북쪽이 위이므로 마커 각도 = 방위각.
 * 부채꼴은 네이티브 각도(angle)로만 돌려 매번 다시 그리지 않는다.
 */
export function HereMarkers({latitude, longitude, heading, size = 30}: Props) {
  const cone = size * 2.2;
  return (
    <>
      {heading !== null && heading !== undefined ? (
        <NaverMapMarkerOverlay
          latitude={latitude}
          longitude={longitude}
          width={cone}
          height={cone}
          anchor={{x: 0.5, y: 0.5}}
          angle={heading}
          zIndex={9}
          isForceShowIcon>
          <View key={`cone-${cone}`} collapsable={false} style={{width: cone, height: cone}}>
            <Svg width={cone} height={cone} viewBox="0 0 64 64">
              <Path d="M32 32 L14 4 A34 34 0 0 1 50 4 Z" fill="#2563eb" fillOpacity={0.28} />
            </Svg>
          </View>
        </NaverMapMarkerOverlay>
      ) : null}
      <NaverMapMarkerOverlay
        latitude={latitude}
        longitude={longitude}
        width={size}
        height={size}
        anchor={{x: 0.5, y: 0.5}}
        zIndex={10}
        isForceShowIcon>
        <View key={`here-${size}`} collapsable={false} style={[styles.wrap, {width: size, height: size}]}>
          <View style={[styles.halo, {width: size, height: size, borderRadius: size / 2}]} />
          <View style={[styles.dot, {width: size * 0.53, height: size * 0.53, borderRadius: size}]} />
        </View>
      </NaverMapMarkerOverlay>
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {alignItems: 'center', justifyContent: 'center'},
  halo: {position: 'absolute', backgroundColor: 'rgba(37,99,235,0.25)'},
  dot: {backgroundColor: '#2563eb', borderWidth: 3, borderColor: '#fff'},
});
