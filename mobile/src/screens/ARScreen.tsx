import React, {useEffect, useMemo, useReducer, useState} from 'react';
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
import {useContainingBuilding, useNearbyBuildings} from '../hooks/useBuildings';
import {useSessionActive} from '../hooks/useSessionActive';
import {useUserLocation} from '../hooks/useUserLocation';
import {useSensors} from '../hooks/useSensors';
import {ArOverlay} from '../components/ArOverlay';
import {computeOverlays, containingLabel} from '../lib/arOverlay';
import {createHeadingCalibrator} from '../lib/arHeading';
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
  const {data: nearby, isLoading} = useNearbyBuildings(
    location?.latitude,
    location?.longitude,
    300,
  );
  const {data: containing} = useContainingBuilding(location?.latitude, location?.longitude);
  const inside = containingLabel(containing);
  const cameraMode = ar.phase === 'camera';
  const [nativePose, setNativePose] = useState<ArPoseEvent | null>(null);
  // 카메라 모드, 또는 네이티브 포즈가 상대 yaw(ARCore)라 나침반 보정이 필요할 때 센서를 켠다
  const needCompass = cameraMode || (ar.phase === 'native' && nativePose?.absolute === false);
  const {sensor: compass} = useSensors(active && needCompass);
  const calibrator = useMemo(() => createHeadingCalibrator(), []);
  const [tracking, setTracking] = useState('normal');
  const screenWidth = Dimensions.get('window').width;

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
      : calibrator.toAbsolute(nativePose.azimuth, compass.azimuth) ?? compass.azimuth;
  }

  const overlays = useMemo(
    () => computeOverlays(location, nearby, azimuth, screenWidth),
    [location, nearby, azimuth, screenWidth],
  );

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
    <View style={styles.container}>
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
      <ArOverlay markers={overlays} loading={isLoading} />
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          {ar.phase === 'native'
            ? `AR 세션(${tracking})`
            : `카메라+센서 모드${ar.fallbackReason ? ` — ${ar.fallbackReason}` : ''}`}{' '}
          {inside ? `· ${inside} ` : ''}· 방위 {azimuth.toFixed(0)}° · 주변 {overlays.length}
        </Text>
      </View>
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
  statusBar: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {color: '#fff', fontSize: 12},
});
