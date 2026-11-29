import React, {useCallback, useMemo, useRef, useState} from 'react';
import {
  Dimensions,
  FlatList,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {ArOverlay} from '../components/ArOverlay';
import {PanoramaView} from '../components/PanoramaView';
import {NAVER_PANORAMA_ENABLED} from '../config/naver';
import {
  useBuildings,
  useContainingBuilding,
  useNearbyBuildings,
} from '../hooks/useBuildings';
import {wrap360} from '../lib/arHeading';
import {computeOverlays, containingLabel} from '../lib/arOverlay';

/** 가좌캠퍼스 중심(기본 가상 위치) */
const CAMPUS_CENTER = {name: '캠퍼스 중심', latitude: 35.1532, longitude: 128.0986};
const DEG_PER_PX = 0.25;

type PanoState = 'on' | 'off';

/**
 * 가상 현장 AR — 현장에 가지 않고 위치를 고르고 시점을 돌려 AR 오버레이를 확인한다.
 * 카메라·AR 세션·GPS·센서를 쓰지 않는다(카메라 소유자 없음).
 * 배경: 네이버 거리뷰(키가 있고 커버리지가 있을 때) / 없으면 시뮬레이션 배경 + 드래그 회전.
 */
export function VirtualARScreen() {
  const [site, setSite] = useState(CAMPUS_CENTER);
  const [azimuth, setAzimuth] = useState(0);
  const [pano, setPano] = useState<PanoState>(NAVER_PANORAMA_ENABLED ? 'on' : 'off');
  const [panoNote, setPanoNote] = useState<string | null>(null);
  const {data: buildings} = useBuildings();
  const {data: nearby, isLoading} = useNearbyBuildings(site.latitude, site.longitude, 300);
  const {data: containing} = useContainingBuilding(site.latitude, site.longitude);
  const inside = containingLabel(containing);
  const screenWidth = Dimensions.get('window').width;

  // 시뮬레이션 배경: 좌우 드래그로 방위각 회전
  const last = useRef(0);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          last.current = 0;
        },
        onPanResponderMove: (_e, g) => {
          const delta = g.dx - last.current;
          last.current = g.dx;
          setAzimuth(a => wrap360(a - delta * DEG_PER_PX));
        },
      }),
    [],
  );

  const onUnavailable = useCallback((reason: 'authFailed' | 'noCoverage' | 'error') => {
    setPano('off');
    setPanoNote(
      reason === 'noCoverage'
        ? '이 위치에는 거리뷰가 없어 시뮬레이션 배경을 표시합니다'
        : reason === 'authFailed'
        ? '네이버 지도 인증에 실패해 시뮬레이션 배경을 표시합니다'
        : '거리뷰를 불러오지 못해 시뮬레이션 배경을 표시합니다',
    );
  }, []);

  const onSelect = (s: typeof CAMPUS_CENTER) => {
    setSite(s);
    // 위치를 바꾸면 거리뷰를 다시 시도한다(이전 위치의 커버리지 없음이 영구적이지 않도록)
    if (NAVER_PANORAMA_ENABLED) {
      setPano('on');
      setPanoNote(null);
    }
  };

  const markers = useMemo(
    () => computeOverlays(site, nearby, azimuth, screenWidth),
    [site, nearby, azimuth, screenWidth],
  );

  const sites = useMemo(
    () => [
      CAMPUS_CENTER,
      ...(buildings ?? []).map(b => ({
        name: b.name,
        latitude: b.latitude,
        longitude: b.longitude,
      })),
    ],
    [buildings],
  );

  return (
    <View style={styles.container}>
      <View style={styles.stage} {...(pano === 'off' ? responder.panHandlers : {})}>
        {pano === 'on' ? (
          <PanoramaView
            latitude={site.latitude}
            longitude={site.longitude}
            onAzimuth={setAzimuth}
            onUnavailable={onUnavailable}
          />
        ) : (
          <View style={styles.sim} pointerEvents="none">
            <View style={styles.sky} />
            <View style={styles.ground} />
          </View>
        )}
        <ArOverlay markers={markers} loading={isLoading} />
        <View style={styles.statusBar} pointerEvents="none">
          <Text style={styles.statusText}>
            가상 위치: {site.name}{inside ? ` (${inside})` : ''} · 방위 {azimuth.toFixed(0)}° · 주변 {markers.length}
            {pano === 'off' ? ' · 시뮬레이션(좌우로 드래그)' : ' · 거리뷰'}
          </Text>
          {panoNote ? <Text style={styles.note}>{panoNote}</Text> : null}
        </View>
      </View>
      <FlatList
        horizontal
        data={sites}
        keyExtractor={(s, i) => `${s.name}-${i}`}
        style={styles.picker}
        showsHorizontalScrollIndicator={false}
        renderItem={({item}) => (
          <TouchableOpacity
            style={[styles.chip, item.name === site.name && styles.chipOn]}
            onPress={() => onSelect(item)}>
            <Text style={[styles.chipText, item.name === site.name && styles.chipTextOn]}>
              {item.name}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  stage: {flex: 1, overflow: 'hidden'},
  sim: StyleSheet.absoluteFill,
  sky: {flex: 1, backgroundColor: '#6aa8e8'},
  ground: {flex: 1, backgroundColor: '#5c7a4a'},
  statusBar: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    maxWidth: '94%',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {color: '#fff', fontSize: 12, textAlign: 'center'},
  note: {color: '#ffd27a', fontSize: 11, textAlign: 'center', marginTop: 2},
  picker: {flexGrow: 0, backgroundColor: '#111', paddingVertical: 8},
  chip: {
    marginHorizontal: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#2a2a2a',
  },
  chipOn: {backgroundColor: '#0066cc'},
  chipText: {color: '#ccc', fontSize: 13},
  chipTextOn: {color: '#fff', fontWeight: '600'},
});
