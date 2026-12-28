import React, {useEffect, useMemo, useRef} from 'react';
import {
  addNaverMapAuthFailureListener,
  NaverMapMarkerOverlay,
  NaverMapPathOverlay,
  NaverMapView,
  type NaverMapViewRef,
} from '@mj-studio/react-native-naver-map';
import type {BuildingSummary} from '../types/building';
import {CampusMarker} from './CampusMarker';
import {HereMarkers} from './HereMarkers';
import {regionForRoute} from '../lib/route';
import type {WalkingRoute} from '../types/route';

interface Props {
  buildings: BuildingSummary[];
  center: {latitude: number; longitude: number};
  /** 마커를 누르면 건물 상세로 이동 */
  onSelect: (buildingId: number) => void;
  /** 네이버 SDK 인증 실패(키 오류·미등록 앱 식별자 등) — 호출 측이 다른 지도로 전환한다 */
  onAuthFailed: () => void;
  /** 거리 라벨(id → '80m'). 있는 건물만 이름과 함께 라벨을 크게 보여 준다(지도가 이름으로 뒤덮이지 않게). */
  labels?: Record<number, string>;
  /** 길찾기 경로. 목적지가 바뀌면 경로 전체가 보이도록 카메라를 옮긴다 */
  route?: WalkingRoute | null;
  /** 현재 위치(모르면 null)와 바라보는 방향(모르면 null) */
  here?: {latitude: number; longitude: number} | null;
  heading?: number | null;
  /** 네이버 로고 위치(위에서 px) — 떠 있는 패널에 가리지 않게 왼쪽 위에 둔다(이용약관: 로고 표시) */
  logoTop?: number;
  /** 선택된 건물(마커를 크게·앞으로) */
  selectedId?: number | null;
  /** 값이 바뀔 때마다 카메라를 그 좌표로 옮긴다(내 위치 버튼) */
  focus?: {latitude: number; longitude: number; nonce: number} | null;
}

/**
 * 네이버 지도 네이티브 SDK(@mj-studio/react-native-naver-map) 기반 캠퍼스 지도.
 * 키가 없으면 이 컴포넌트를 렌더하지 않는다(MapScreen 이 react-native-maps 로 대체).
 */
export function NaverCampusMap({buildings, center, onSelect, onAuthFailed, labels, focus, selectedId, route, logoTop = 120, here = null, heading = null}: Props) {
  const ref = useRef<NaverMapViewRef>(null);
  useEffect(() => {
    if (focus) {
      ref.current?.animateCameraTo({latitude: focus.latitude, longitude: focus.longitude, duration: 400});
    }
  }, [focus]);

  // 위치 갱신으로 경로가 다시 계산될 때마다 카메라가 튀지 않게, 목적지가 바뀔 때만 맞춘다
  const fitted = useRef<number | null>(null);
  useEffect(() => {
    if (!route) {
      fitted.current = null;
      return;
    }
    const region = regionForRoute(route.points);
    if (region && fitted.current !== route.destination.id) {
      fitted.current = route.destination.id;
      ref.current?.animateRegionTo({...region, duration: 500});
    }
  }, [route]);
  useEffect(() => {
    // 첫 지도를 만들기 전에 등록해야 인증 실패를 받는다
    const sub = addNaverMapAuthFailureListener(() => onAuthFailed());
    return () => sub.remove();
  }, [onAuthFailed]);

  // 마커 58개는 건물·라벨·선택이 바뀔 때만 다시 만든다 — 위치·방향 갱신(0.2초마다)이나 시트 상태로 지도 화면이 다시 그려질 때
  // 마커 그림(커스텀 뷰)을 매번 다시 찍지 않게
  const markers = useMemo(
    () =>
      buildings.map(b => {
        const label = labels?.[b.id];
        const selected = b.id === selectedId;
        const size = selected ? 44 : label ? 36 : 30;
        return (
          <NaverMapMarkerOverlay
            key={b.id}
            latitude={b.latitude}
            longitude={b.longitude}
            width={size}
            height={size}
            anchor={{x: 0.5, y: 0.5}}
            caption={{
              text: label ? `${b.name} ${label}` : b.name,
              textSize: label || selected ? 13 : 11,
              color: '#111827',
              haloColor: '#ffffff',
              offset: 2,
            }}
            zIndex={selected ? 20 : label ? 5 : 0}
            onTap={() => onSelect(b.id)}>
            <CampusMarker name={b.name} college={b.college} size={size} selected={selected} />
          </NaverMapMarkerOverlay>
        );
      }),
    [buildings, labels, selectedId, onSelect],
  );

  return (
    <NaverMapView
      ref={ref}
      style={{flex: 1}}
      initialCamera={{latitude: center.latitude, longitude: center.longitude, zoom: 16}}
      isShowLocationButton={false}
      isShowZoomControls={false}
      isShowScaleBar={false}
      logoAlign="TopLeft"
      logoMargin={{top: logoTop, left: 16}}
      isShowCompass>
      {route && route.points.length >= 2 ? (
        <NaverMapPathOverlay
          coords={route.points}
          width={7}
          color="#0b57b5"
          outlineWidth={2}
          outlineColor="#ffffff"
        />
      ) : null}
      {markers}
      {here ? <HereMarkers latitude={here.latitude} longitude={here.longitude} heading={heading} /> : null}
    </NaverMapView>
  );
}
