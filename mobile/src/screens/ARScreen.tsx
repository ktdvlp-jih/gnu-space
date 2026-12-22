import React, {useEffect, useMemo, useReducer, useRef, useState} from 'react';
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
import {DistanceChips} from '../components/DistanceChips';
import {RouteHud} from '../components/RouteHud';
import {useRouteGuide} from '../hooks/useRouteGuide';
import {awayFromCampus, awayText} from '../lib/campus';
import {haversineMeters} from '../lib/geo';
import {useAppStore} from '../store/useAppStore';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';
import {useFloatingInsets} from '../ui/useFloatingInsets';
import {useExploreTop} from './ExploreScreen';
import {CAMERA_FOV_DEG, DEFAULT_MAX_DISTANCE, MAX_LABELS} from '../config/ar';
import {computeOverlays, containingLabel, HYST_METERS} from '../lib/arOverlay';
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
  const {location} = useUserLocation(true, active);
  // 거리 상한(50/100/200m). 히스테리시스 여유(+15m)까지 서버에서 받아 둔다.
  const [maxDistance, setMaxDistance] = useState<number>(DEFAULT_MAX_DISTANCE);
  // 건물 목록은 메모리에 있으므로 GPS 가 움직일 때마다 서버를 부르지 않고 거리를 즉시 다시 계산한다
  const {data: buildings} = useBuildings();
  const exploreTop = useExploreTop();
  const {tabBottom, aboveTabBar} = useFloatingInsets();
  const setRouteTargetId = useAppStore(s => s.setRouteTargetId);
  const routeTargetId = useAppStore(s => s.routeTargetId);
  const routing = routeTargetId !== null;
  const destination = useMemo(() => (buildings ?? []).find(b => b.id === routeTargetId) ?? null, [buildings, routeTargetId]);
  const nearby = useMemo(() => {
    const list = nearbyFromBuildings(buildings, location, maxDistance + HYST_METERS);
    // 목적지는 거리 상한 밖이어도 넣는다(시야 안이면 라벨, 밖이면 가장자리 안내)
    if (destination && location && !list.some(b => b.id === destination.id)) {
      list.push({
        id: destination.id,
        name: destination.name,
        latitude: destination.latitude,
        longitude: destination.longitude,
        college: destination.college,
        distanceMeters: haversineMeters(location.latitude, location.longitude, destination.latitude, destination.longitude),
      });
    }
    return list;
  }, [buildings, location, maxDistance, destination]);
  const isLoading = buildings === undefined;
  const {data: containing} = useContainingBuilding(location?.latitude, location?.longitude);
  const inside = containingLabel(containing);
  const cameraMode = ar.phase === 'camera';
  const [nativePose, setNativePose] = useState<ArPoseEvent | null>(null);
  // 카메라 모드, 또는 네이티브 포즈가 상대 yaw(ARCore)라 나침반 보정이 필요할 때 센서를 켠다
  const needCompass = cameraMode || (ar.phase === 'native' && nativePose?.absolute === false);
  const {sensor: compass, ready: compassReady} = useSensors(active && needCompass);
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

  let azimuth = compass.azimuth;
  if (ar.phase === 'native' && nativePose) {
    azimuth = nativePose.absolute
      ? nativePose.azimuth
      : calibrator.toAbsolute(nativePose.azimuth, compassReady ? compass.azimuth : null) ?? compass.azimuth;
  }

  // 나침반 노이즈로 라벨이 떨지 않도록 순환 저역통과로 평활화한다
  const smoothAz = useMemo(() => {
    smoothed.current = smoothAzimuth(smoothed.current, azimuth);
    return smoothed.current;
  }, [azimuth]);

  const overlay = useMemo(
    () =>
      computeOverlays({
        position: location,
        nearby,
        azimuth: smoothAz,
        fovDeg: CAMERA_FOV_DEG,
        maxDistance,
        maxCount: MAX_LABELS,
        viewport,
        band: routing
          ? {top: exploreTop + 120, bottom: viewport.height - tabBottom - 250}
          : {top: exploreTop + 64, bottom: viewport.height - aboveTabBar - 60},
        prevVisibleIds: prevVisible.current,
        pinnedId: routeTargetId,
      }),
    [location, nearby, smoothAz, maxDistance, viewport, routing, exploreTop, tabBottom, aboveTabBar, routeTargetId],
  );
  useEffect(() => {
    prevVisible.current = overlay.visibleIds;
  }, [overlay]);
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
      <ArOverlay markers={overlay.markers} pinnedEdge={overlay.pinnedEdge} pinnedId={routeTargetId} loading={isLoading} variant="card" />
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
          <DistanceChips value={maxDistance} onChange={setMaxDistance} top={exploreTop + 64} />
          <View style={[styles.statusBar, {bottom: aboveTabBar}]} pointerEvents="none">
            <Glass radius={999} style={styles.statusPill}>
              <AppText weight="semibold" size={12}>
                {ar.phase === 'native'
                  ? `AR 세션(${tracking})`
                  : `카메라+센서 모드${ar.fallbackReason ? ` — ${ar.fallbackReason}` : ''}`}
                {awayFromCampus(location) !== null ? ` · 캠퍼스에서 ${awayText(awayFromCampus(location)!)} (AR 가상으로 체험하세요)` : ''}
                {inside ? ` · ${inside}` : ''} · 방위 {smoothAz.toFixed(0)}° · 보이는 건물 {overlay.markers.length}
              </AppText>
            </Glass>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  statusBar: {position: 'absolute', left: 16, right: 16, alignItems: 'center'},
  statusPill: {paddingHorizontal: 14, paddingVertical: 8},
});
