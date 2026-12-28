import React, {useCallback, useEffect, useMemo, useReducer, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Dimensions,
  NativeModules,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import {NATIVE_AR_ENABLED} from '../config/features';
import {useBuildings, useContainingBuilding} from '../hooks/useBuildings';
import {nearbyFromBuildings} from '../lib/geo';
import {useSessionActive} from '../hooks/useSessionActive';
import {useUserLocation} from '../hooks/useUserLocation';
import {useSensors} from '../hooks/useSensors';
import {ArOverlay} from '../components/ArOverlay';
import {DISTANCE_CHIPS_HEIGHT, DistanceChips} from '../components/DistanceChips';
import {FovControl} from '../components/FovControl';
import {RouteHud} from '../components/RouteHud';
import {RoutePathLine} from '../components/RoutePathLine';
import {useRouteGuide} from '../hooks/useRouteGuide';
import {awayFromCampus, awayText} from '../lib/campus';
import {haversineMeters} from '../lib/geo';
import {useAppStore} from '../store/useAppStore';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';
import {useFloatingInsets} from '../ui/useFloatingInsets';
import {useExploreTop} from './ExploreScreen';
import {
  AR_FOV_CONTROL_ENABLED,
  AR_LABEL_ANIM_MS,
  AR_LABEL_UPDATE_MS,
  AR_TEST_LOCATION_ENABLED,
  DEFAULT_MAX_DISTANCE,
  MAX_LABELS,
} from '../config/ar';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {AR_CONTROLS_TOGGLE_SIZE, ArControlsToggle} from '../components/ArControlsToggle';
import {AR_TEST_POINT_NAME, resolveArLocation} from '../lib/arTestLocation';
import {ArTestLocationToggle} from '../components/ArTestLocationToggle';
import {BuildingSheet} from '../components/BuildingSheet';
import {applyFovAdjust, resolveCameraFov} from '../lib/fov';
import {computeOverlays, containingLabel, HYST_METERS, type OverlayResult} from '../lib/arOverlay';
import {createAngleAverager, exitX, withExiting, type DisplayMarker} from '../lib/arLabelMotion';
import {createHeadingCalibrator, smoothAzimuth} from '../lib/arHeading';
import {AR_INITIAL, arReducer, RELEASE_DELAY_MS} from '../lib/arSession';
import {ArPoseEvent, GSCARSessionView} from '../native/GSCARSessionView';

export function ARScreen() {
  // 포커스 + foreground 일 때만 카메라·GPS·센서를 켠다 (탭은 비활성 시에도 마운트 유지됨)
  const active = useSessionActive();
  // 카메라 소유자는 항상 하나다: 네이티브 AR 세션 뷰 또는 Vision Camera (lib/arSession.ts)
  const [ar, dispatch] = useReducer(arReducer, AR_INITIAL);
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const {location: gpsLocation} = useUserLocation(true, active);
  // 개발 빌드에서는 위치를 테스트 위치(교육문화센터 앞)로 고정해 볼 수 있다(카메라·나침반은 실제). 출시 빌드는 항상 GPS.
  const [testLocationOn, setTestLocationOn] = useState(false);
  const {location, isTest: testLocation} = resolveArLocation(gpsLocation, testLocationOn, AR_TEST_LOCATION_ENABLED);
  // 거리 상한(50/100/200m). 히스테리시스 여유(+15m)까지 서버에서 받아 둔다.
  const [maxDistance, setMaxDistance] = useState<number>(DEFAULT_MAX_DISTANCE);
  // 가로 시야각: 기기 FOV 조회 경로가 아직 없어 기본값(세로 60°)에 사용자의 수동 보정을 더한다(lib/fov.ts)
  const [fovAdjust, setFovAdjust] = useState(0);
  const fovDeg = applyFovAdjust(resolveCameraFov(null).deg, fovAdjust);
  // 건물 목록은 메모리에 있으므로 GPS 가 움직일 때마다 서버를 부르지 않고 거리를 즉시 다시 계산한다
  const {data: buildings} = useBuildings();
  const exploreTop = useExploreTop();
  const {tabBottom, aboveTabBar} = useFloatingInsets();
  const setRouteTargetId = useAppStore(s => s.setRouteTargetId);
  const controlsHidden = useAppStore(s => s.arControlsHidden);
  const setControlsHidden = useAppStore(s => s.setArControlsHidden);
  // 라벨을 누르면 화면을 떠나지 않고 바닥에 건물 시트를 띄운다(지도·AR 가상과 같은 규칙). 자세한 정보는 시트의 '상세 보기'
  // (건물 상세로 가면 카메라는 화면 포커스를 잃어 useSessionActive 로 멈춘다).
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const openBuilding = useCallback((id: number) => setSelectedId(id), []);
  const closeBuilding = useCallback(() => setSelectedId(null), []);
  const openSelectedDetail = useCallback(() => {
    if (selectedId !== null) {
      navigation.navigate('BuildingDetail', {buildingId: selectedId});
    }
  }, [navigation, selectedId]);
  const routeTargetId = useAppStore(s => s.routeTargetId);
  const routing = routeTargetId !== null;
  const routeToSelected = useCallback(() => {
    if (selectedId !== null) {
      setSelectedId(null);
      setRouteTargetId(selectedId);
    }
  }, [selectedId, setRouteTargetId]);
  // 강조(핀)할 건물: 길안내 중이면 목적지, 아니면 시트에 띄운 건물 — 거리 상한 밖이어도 라벨·가장자리 안내를 유지한다
  const pinnedId = routeTargetId ?? selectedId;
  const destination = useMemo(() => (buildings ?? []).find(b => b.id === routeTargetId) ?? null, [buildings, routeTargetId]);
  const selected = useMemo(() => (buildings ?? []).find(b => b.id === selectedId) ?? null, [buildings, selectedId]);
  const pinned = destination ?? selected;
  const nearby = useMemo(() => {
    const list = nearbyFromBuildings(buildings, location, maxDistance + HYST_METERS);
    // 목적지(또는 고른 건물)는 거리 상한 밖이어도 넣는다(시야 안이면 라벨, 밖이면 가장자리 안내)
    if (pinned && location && !list.some(b => b.id === pinned.id)) {
      list.push({
        id: pinned.id,
        name: pinned.name,
        latitude: pinned.latitude,
        longitude: pinned.longitude,
        college: pinned.college,
        distanceMeters: haversineMeters(location.latitude, location.longitude, pinned.latitude, pinned.longitude),
      });
    }
    return list;
  }, [buildings, location, maxDistance, pinned]);
  const isLoading = buildings === undefined;
  const {data: containing} = useContainingBuilding(location?.latitude, location?.longitude);
  const inside = containingLabel(containing);
  const cameraMode = ar.phase === 'camera';
  const [nativePose, setNativePose] = useState<ArPoseEvent | null>(null);
  // 카메라 모드, 또는 네이티브 포즈가 상대 yaw(ARCore)라 나침반 보정이 필요할 때 센서를 켠다
  const needCompass = cameraMode || (ar.phase === 'native' && nativePose?.absolute === false);
  // 위치를 넘겨 자북 → 진북 편각을 맞춘다(건물 방위는 진북 기준)
  const {sensor: compass} = useSensors(active && needCompass, location);
  const calibrator = useMemo(() => createHeadingCalibrator(), []);
  const [tracking, setTracking] = useState('normal');
  const win = Dimensions.get('window');
  const [viewport, setViewport] = useState({width: win.width, height: win.height * 0.7});
  const prevVisible = useRef<ReadonlySet<number>>(new Set());
  const smoothed = useRef<number | null>(null);

  // 1) AR 지원 여부 확인 → native / camera 결정
  useEffect(() => {
    let mounted = true;
    const module = NativeModules.GSCARModule as
      | {isARSupported(): Promise<boolean>}
      | undefined;
    // Android 의 네이티브 AR 뷰는 권한을 요청하지 않으므로 먼저 요청한다.
    const ready =
      Platform.OS === 'android' && NATIVE_AR_ENABLED
        ? PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA).then(
            r => r === PermissionsAndroid.RESULTS.GRANTED,
          )
        : Promise.resolve(true);
    ready
      .then(ok => (ok && module ? module.isARSupported() : false))
      .catch(() => false)
      .then(supported => {
        if (mounted) {
          dispatch({type: 'SUPPORT_RESOLVED', supported, enabled: NATIVE_AR_ENABLED});
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // 2) 네이티브 뷰를 내린 뒤 카메라 리소스가 해제되도록 기다렸다가 카메라 모드로 전환
  useEffect(() => {
    if (ar.phase !== 'releasing') {
      return;
    }
    const t = setTimeout(() => dispatch({type: 'RELEASED'}), RELEASE_DELAY_MS);
    return () => clearTimeout(t);
  }, [ar.phase]);

  // 3) Vision Camera 권한은 카메라 모드에서만 요청한다(네이티브 AR 은 자체적으로 요청)
  useEffect(() => {
    if (cameraMode && !hasPermission) {
      requestPermission();
    }
  }, [cameraMode, hasPermission, requestPermission]);

  // 방위를 아직 모르면 null — 센서 첫 값을 받기 전의 0 을 북쪽으로 쓰지 않는다(그동안 라벨·길안내 화살표를 그리지 않는다)
  const compassAz = compass.valid ? compass.azimuth : null;
  let azimuth: number | null = compassAz;
  if (ar.phase === 'native' && nativePose) {
    azimuth = nativePose.absolute
      ? nativePose.azimuth
      : calibrator.toAbsolute(nativePose.azimuth, compassAz) ?? compassAz;
  }

  // 나침반 노이즈로 라벨이 떨지 않도록 순환 저역통과로 평활화한다
  const smoothAz = useMemo(() => {
    if (azimuth === null) {
      return smoothed.current;
    }
    smoothed.current = smoothAzimuth(smoothed.current, azimuth);
    return smoothed.current;
  }, [azimuth]);

  // 라벨은 센서 값마다 옮기지 않는다(글자가 계속 떨린다). AR_LABEL_UPDATE_MS 마다 한 번, 그동안 들어온 방위의 평균으로
  // 위치를 다시 정하고, 라벨은 주기보다 조금 긴 시간 동안 새 위치로 미끄러진다(ArOverlay animateMs) — 주기 사이도 끊기지 않는다.
  const headingAvg = useMemo(() => createAngleAverager(), []);
  useEffect(() => {
    if (smoothAz !== null) {
      headingAvg.add(smoothAz);
    }
  }, [headingAvg, smoothAz]);
  const band = useMemo(
    () =>
      routing
        ? {top: exploreTop + 120, bottom: viewport.height - tabBottom - 250}
        : {top: exploreTop + 64, bottom: viewport.height - aboveTabBar - 60},
    [routing, exploreTop, viewport.height, tabBottom, aboveTabBar],
  );
  // 주기 계산은 항상 최신 입력을 읽는다(입력이 바뀔 때마다 타이머를 다시 만들지 않는다)
  const latest = useRef({location, nearby, azimuth: smoothAz, fovDeg, maxDistance, viewport, band, pinnedId});
  latest.current = {location, nearby, azimuth: smoothAz, fovDeg, maxDistance, viewport, band, pinnedId};
  const [overlay, setOverlay] = useState<OverlayResult>({markers: [], visibleIds: new Set(), pinnedEdge: null});
  const [shown, setShown] = useState<DisplayMarker[]>([]);
  const tick = useCallback(() => {
    const l = latest.current;
    const az = headingAvg.take() ?? l.azimuth;
    if (az === null) {
      // 방위를 아직 모른다 — 라벨을 그리지 않는다
      prevVisible.current = new Set();
      setOverlay({markers: [], visibleIds: new Set(), pinnedEdge: null});
      setShown([]);
      return;
    }
    const next = computeOverlays({
      position: l.location,
      nearby: l.nearby,
      azimuth: az,
      fovDeg: l.fovDeg,
      maxDistance: l.maxDistance,
      maxCount: MAX_LABELS,
      viewport: l.viewport,
      band: l.band,
      prevVisibleIds: prevVisible.current,
      pinnedId: l.pinnedId,
    });
    prevVisible.current = next.visibleIds;
    setOverlay(next);
    // 시야에서 빠진 라벨은 바로 지우지 않고 한 주기 동안 화면 밖 쪽으로 미끄러지며 흐려진다
    setShown(prev => withExiting(prev, next.markers, m => exitX(m, l.location, az, l.fovDeg, l.viewport.width)));
  }, [headingAvg]);
  useEffect(() => {
    if (!active) {
      return;
    }
    const id = setInterval(tick, AR_LABEL_UPDATE_MS);
    return () => clearInterval(id);
  }, [active, tick]);
  // 사용자가 바꾼 설정(테스트 위치 포함)·화면 크기·위치 확보·건물 목록 도착은 다음 주기를 기다리지 않고 바로 반영한다
  const hasLocation = location != null;
  const headingKnown = smoothAz !== null;
  useEffect(() => {
    if (active) {
      tick();
    }
  }, [active, tick, maxDistance, fovDeg, pinnedId, band, viewport.width, hasLocation, isLoading, testLocation, headingKnown]);
  const guideInfo = useRouteGuide(location, smoothAz);

  if (ar.phase === 'resolving' || ar.phase === 'releasing') {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (ar.phase === 'denied' || (cameraMode && !hasPermission)) {
    return (
      <View style={styles.center}>
        <Text>카메라 권한이 필요합니다. 설정에서 허용해 주세요.</Text>
      </View>
    );
  }

  if (cameraMode && !device) {
    return (
      <View style={styles.center}>
        <Text>카메라를 사용할 수 없습니다.</Text>
      </View>
    );
  }

  return (
    <View
      style={styles.container}
      onLayout={e => setViewport({width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height})}>
      {ar.phase === 'native' ? (
        <GSCARSessionView
          style={StyleSheet.absoluteFill}
          active={active}
          onPose={e => setNativePose(e.nativeEvent)}
          onTracking={e => setTracking(e.nativeEvent.state)}
          onSessionError={e =>
            dispatch({
              type: 'NATIVE_ERROR',
              code: e.nativeEvent.code,
              message: e.nativeEvent.message,
            })
          }
        />
      ) : (
        <Camera style={StyleSheet.absoluteFill} device={device!} isActive={active} />
      )}
      <ArOverlay
        markers={shown}
        pinnedEdge={overlay.pinnedEdge}
        pinnedId={pinnedId}
        loading={isLoading}
        variant="card"
        animateMs={AR_LABEL_ANIM_MS}
        onPress={openBuilding}
      />
      {routing && guideInfo.route && location && smoothAz !== null ? (
        // 실제 길(보행로)을 화면 바닥에 그린다. 네이티브 AR 이면 카메라 위아래 기울기까지 반영(폴백 카메라는 세워 든 것으로 본다)
        <RoutePathLine
          points={guideInfo.route.points}
          here={location}
          azimuth={smoothAz}
          fovDeg={fovDeg}
          viewport={viewport}
          pitchDeg={ar.phase === 'native' && nativePose ? nativePose.pitch : 0}
        />
      ) : null}
      {routing ? (
        <RouteHud
          destinationName={destination?.name ?? '목적지'}
          route={guideInfo.route}
          state={guideInfo.state}
          here={location}
          error={guideInfo.error}
          top={exploreTop}
          bottom={tabBottom}
          onRetry={guideInfo.retry}
          onEnd={() => setRouteTargetId(null)}
        />
      ) : (
        <>
          {/* 화면 도구 숨기기: 숨기면 이 버튼과 건물 라벨만 남는다 */}
          <ArControlsToggle hidden={controlsHidden} onChange={setControlsHidden} top={exploreTop + 64} />
          {controlsHidden ? null : (
            <>
              <DistanceChips value={maxDistance} onChange={setMaxDistance} top={exploreTop + 64 + AR_CONTROLS_TOGGLE_SIZE + 8} />
              {AR_FOV_CONTROL_ENABLED ? (
                <FovControl
                  fovDeg={fovDeg}
                  adjust={fovAdjust}
                  onChange={setFovAdjust}
                  top={exploreTop + 64 + AR_CONTROLS_TOGGLE_SIZE + 8 + DISTANCE_CHIPS_HEIGHT + 8}
                />
              ) : null}
              {AR_TEST_LOCATION_ENABLED ? (
                <ArTestLocationToggle on={testLocationOn} onChange={setTestLocationOn} top={exploreTop + 64} />
              ) : null}
              {/* 건물 시트가 떠 있으면 같은 자리의 상태 줄은 감춘다(바닥에는 하나만) */}
              <View style={[styles.statusBar, {bottom: aboveTabBar}, selected && styles.gone]} pointerEvents="none">
                <Glass radius={999} style={styles.statusPill}>
                  <AppText weight="semibold" size={12}>
                    {ar.phase === 'native'
                      ? `AR 세션(${tracking})`
                      : `카메라+센서 모드${ar.fallbackReason ? ` — ${ar.fallbackReason}` : ''}`}
                    {testLocation ? ` · 테스트 위치(${AR_TEST_POINT_NAME})` : ''}
                    {awayFromCampus(location) !== null ? ` · 캠퍼스에서 ${awayText(awayFromCampus(location)!)} (AR 가상으로 체험하세요)` : ''}
                    {inside ? ` · ${inside}` : ''} · {headingKnown ? `방위 ${smoothAz!.toFixed(0)}°` : '방위 확인 중'} · 보이는 건물 {overlay.markers.length}
                  </AppText>
                </Glass>
              </View>
            </>
          )}
          {selected ? (
            <BuildingSheet
              key={selected.id}
              building={selected}
              top={exploreTop}
              bottom={aboveTabBar}
              onClose={closeBuilding}
              onRoute={routeToSelected}
              onOpenDetail={openSelectedDetail}
              secondary="detail"
            />
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  gone: {display: 'none'},
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  statusBar: {position: 'absolute', left: 16, right: 16, alignItems: 'center'},
  statusPill: {paddingHorizontal: 14, paddingVertical: 8},
});
