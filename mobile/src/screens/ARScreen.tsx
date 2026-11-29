import React, {useEffect, useMemo} from 'react';
import {
  ActivityIndicator,
  Dimensions,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import {useNearbyBuildings} from '../hooks/useBuildings';
import {useSessionActive} from '../hooks/useSessionActive';
import {useUserLocation} from '../hooks/useUserLocation';
import {bearingDegrees, calcOverlayPosition, useSensors} from '../hooks/useSensors';

const COLLEGE_COLORS: Record<string, string> = {
  본부: '#2196F3',
  약학대학: '#9C27B0',
  자연과학대학: '#4CAF50',
  인문대학: '#FF9800',
  법과대학: '#795548',
  경영대학: '#E91E63',
  사회과학대학: '#00BCD4',
  기숙사: '#607D8B',
};

export function ARScreen() {
  // 포커스 + foreground 일 때만 카메라·GPS·센서를 켠다 (탭은 비활성 시에도 마운트 유지됨)
  const active = useSessionActive();
  const device = useCameraDevice('back');
  const {hasPermission, requestPermission} = useCameraPermission();
  const {location} = useUserLocation(true, active);
  const {data: nearby, isLoading} = useNearbyBuildings(
    location?.latitude,
    location?.longitude,
    300,
  );
  const {sensor, arSupported} = useSensors(active);
  const screenWidth = Dimensions.get('window').width;

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  const overlays = useMemo(() => {
    if (!location || !nearby) return [];
    return nearby.map(b => {
      const bearing = bearingDegrees(
        location.latitude,
        location.longitude,
        b.latitude,
        b.longitude,
      );
      const x = calcOverlayPosition(sensor.azimuth, bearing, screenWidth);
      return {...b, x, color: COLLEGE_COLORS[b.college ?? ''] ?? '#4CAF50'};
    });
  }, [location, nearby, sensor.azimuth, screenWidth]);

  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text>카메라 권한이 필요합니다. 설정에서 허용해 주세요.</Text>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.center}>
        <Text>카메라를 사용할 수 없습니다.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera style={StyleSheet.absoluteFill} device={device} isActive={active} />
      {isLoading ? (
        <ActivityIndicator style={styles.loader} color="#fff" />
      ) : (
        overlays.map(b => (
          <View
            key={b.id}
            style={[
              styles.marker,
              {
                left: Math.max(8, Math.min(screenWidth - 120, b.x - 60)),
                backgroundColor: b.color + 'B3',
              },
            ]}>
            <Text style={styles.markerText}>{b.name}</Text>
            <Text style={styles.distance}>{Math.round(b.distanceMeters)}m</Text>
          </View>
        ))
      )}
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          AR {arSupported ? '네이티브 지원' : '센서 모드'} · 방위{' '}
          {sensor.azimuth.toFixed(0)}° · 주변 {overlays.length}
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
  loader: {position: 'absolute', top: '50%'},
  marker: {
    position: 'absolute',
    top: '40%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    minWidth: 80,
  },
  markerText: {color: '#fff', fontWeight: '700', fontSize: 13},
  distance: {color: '#fff', fontSize: 11, marginTop: 2},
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
