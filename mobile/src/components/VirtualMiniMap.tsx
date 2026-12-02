import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {
  addNaverMapAuthFailureListener,
  NaverMapMarkerOverlay,
  NaverMapView,
  type NaverMapViewRef,
} from '@mj-studio/react-native-naver-map';
import Svg, {Path} from 'react-native-svg';
import type {BuildingSummary} from '../types/building';
import {CampusMarker} from './CampusMarker';

export interface MiniMapSite {
  name: string;
  latitude: number;
  longitude: number;
}

interface Props {
  buildings: BuildingSummary[];
  /** 현재 가상 위치(거리뷰·AR 마커의 기준) */
  site: MiniMapSite;
  /** 건물 마커를 누르면 그 건물로 가상 위치를 옮긴다 */
  onSelect: (site: MiniMapSite) => void;
  /** 바라보는 방향(0~360, 북쪽 기준). 있으면 현재 위치에 시야 부채꼴을 그린다 */
  heading?: number;
  /** 위쪽 여백(상단 알약과 겹치지 않게) */
  top?: number;
}


/**
 * 가상 현장 AR 우측 상단 미니맵(네이버 네이티브 지도).
 * 건물 마커(주황)를 누르면 거리뷰·AR 마커가 그 위치로 이동하고, 현재 위치는 빨간 마커로 표시한다.
 * 네이버 SDK 인증이 실패하면 아무것도 그리지 않는다(거리뷰·AR 은 그대로 동작).
 */
export function VirtualMiniMap({buildings, site, onSelect, top = 10, heading}: Props) {
  const ref = useRef<NaverMapViewRef>(null);
  const [expanded, setExpanded] = useState(false);
  const [authFailed, setAuthFailed] = useState(false);
  // 첫 카메라는 마운트 시점 위치. 이후 이동은 애니메이션으로 따라간다.
  const initial = useRef(site);

  useEffect(() => {
    const sub = addNaverMapAuthFailureListener(() => setAuthFailed(true));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    ref.current?.animateCameraTo({latitude: site.latitude, longitude: site.longitude, duration: 300});
  }, [site.latitude, site.longitude]);

  if (authFailed) {
    return null;
  }

  return (
    <View style={[styles.box, expanded ? styles.boxOpen : styles.boxClosed, {top}]}>
      <NaverMapView
        ref={ref}
        style={styles.map}
        initialCamera={{
          latitude: initial.current.latitude,
          longitude: initial.current.longitude,
          zoom: expanded ? 16 : 15,
        }}
        isShowCompass={false}
        isShowLocationButton={false}
        isShowScaleBar={false}
        isShowZoomControls={expanded}
        isRotateGesturesEnabled={false}
        isTiltGesturesEnabled={false}>
        {buildings.map(b => (
          <NaverMapMarkerOverlay
            key={b.id}
            latitude={b.latitude}
            longitude={b.longitude}
            width={22}
            height={22}
            anchor={{x: 0.5, y: 0.5}}
            caption={expanded ? {text: b.name, textSize: 11, color: '#111827', haloColor: '#ffffff', offset: 2} : undefined}
            onTap={() => onSelect({name: b.name, latitude: b.latitude, longitude: b.longitude})}>
            <CampusMarker name={b.name} college={b.college} size={22} />
          </NaverMapMarkerOverlay>
        ))}
        {/* 바라보는 방향: 부채꼴(위쪽 = 북쪽 기준 0°). 지도는 회전하지 않으므로 마커 각도 = 방위각 */}
        {heading !== undefined ? (
          <NaverMapMarkerOverlay
            latitude={site.latitude}
            longitude={site.longitude}
            width={64}
            height={64}
            anchor={{x: 0.5, y: 0.5}}
            angle={heading}
            zIndex={9}
            isForceShowIcon>
            <View key="cone" collapsable={false} style={styles.coneWrap}>
              <Svg width={64} height={64} viewBox="0 0 64 64">
                <Path d="M32 32 L14 4 A34 34 0 0 1 50 4 Z" fill="#2563eb" fillOpacity={0.28} />
              </Svg>
            </View>
          </NaverMapMarkerOverlay>
        ) : null}
        {/* 현재 위치: 파란 점 + 흰 테두리 + 옅은 후광 */}
        <NaverMapMarkerOverlay
          latitude={site.latitude}
          longitude={site.longitude}
          width={30}
          height={30}
          anchor={{x: 0.5, y: 0.5}}
          zIndex={10}
          isForceShowIcon>
          <View key="here" collapsable={false} style={styles.hereWrap}>
            <View style={styles.hereHalo} />
            <View style={styles.hereDot} />
          </View>
        </NaverMapMarkerOverlay>
      </NaverMapView>
      <TouchableOpacity
        style={styles.toggle}
        onPress={() => setExpanded(e => !e)}
        accessibilityRole="button"
        accessibilityLabel={expanded ? '미니맵 줄이기' : '미니맵 크게 보기'}>
        <Text style={styles.toggleText}>{expanded ? '↙' : '↗'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    top: 10,
    right: 10,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#111827',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 6},
    backgroundColor: '#dfe6ee',
  },
  boxClosed: {width: 104, height: 104},
  boxOpen: {width: 280, height: 260},
  map: {flex: 1},
  coneWrap: {width: 64, height: 64},
  hereWrap: {width: 30, height: 30, alignItems: 'center', justifyContent: 'center'},
  hereHalo: {position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(37,99,235,0.25)'},
  hereDot: {width: 16, height: 16, borderRadius: 8, backgroundColor: '#2563eb', borderWidth: 3, borderColor: '#fff'},
  toggle: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: '#2aa7e8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {color: '#fff', fontSize: 16, fontWeight: '700'},
});
