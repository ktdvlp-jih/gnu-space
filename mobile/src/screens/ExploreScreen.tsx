import React from 'react';
import {StyleSheet, View} from 'react-native';
import {ModeToggle} from '../components/ModeToggle';
import {useAppStore} from '../store/useAppStore';
import {ARScreen} from './ARScreen';
import {MapScreen} from './MapScreen';

/**
 * 위치 기반(지도) ↔ AR 토글 화면.
 * 한 번에 하나의 모드만 마운트한다 — AR 모드에서 지도로 돌아가면 ARScreen 이 언마운트되어
 * 카메라·AR 세션·GPS·센서가 모두 해제된다(CAMERA-AR-LIFECYCLE.md).
 */
export function ExploreScreen() {
  const mode = useAppStore(s => s.exploreMode);
  const setMode = useAppStore(s => s.setExploreMode);

  return (
    <View style={styles.container}>
      <ModeToggle mode={mode} onChange={setMode} />
      <View style={styles.body}>{mode === 'map' ? <MapScreen /> : <ARScreen />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#fff'},
  body: {flex: 1},
});
