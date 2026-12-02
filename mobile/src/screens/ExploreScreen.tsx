import React from 'react';
import {View} from 'react-native';
import {ModeToggle} from '../components/ModeToggle';
import {useAppStore} from '../store/useAppStore';
import {colors} from '../theme/tokens';
import {useFloatingInsets} from '../ui/useFloatingInsets';
import {ARScreen} from './ARScreen';
import {MapScreen} from './MapScreen';
import {VirtualARScreen} from './VirtualARScreen';

/** 모드 전환 세그먼트 아래쪽부터 화면 요소를 둘 수 있는 위치(상단 안전 영역 + 세그먼트 52 + 여백) */
export function useExploreTop(): number {
  const {top} = useFloatingInsets();
  return top + 8 + 52 + 12;
}

/**
 * 위치 기반(지도) ↔ AR 현장 ↔ AR 가상 토글 화면. 지도·카메라가 전체 화면이고 세그먼트는 그 위에 떠 있다.
 * 한 번에 하나의 모드만 마운트한다 — AR 모드에서 지도로 돌아가면 ARScreen 이 언마운트되어
 * 카메라·AR 세션·GPS·센서가 모두 해제된다(CAMERA-AR-LIFECYCLE.md).
 * 길찾기 중(위치 기반)에는 안내 배너가 세그먼트 자리를 쓴다.
 */
export function ExploreScreen() {
  const mode = useAppStore(s => s.exploreMode);
  const setMode = useAppStore(s => s.setExploreMode);
  const routing = useAppStore(s => s.routeTargetId !== null);
  const {top} = useFloatingInsets();

  return (
    <View style={{flex: 1, backgroundColor: colors.bg}}>
      {mode === 'map' ? <MapScreen /> : mode === 'ar' ? <ARScreen /> : <VirtualARScreen />}
      {routing && mode === 'map' ? null : (
        <View style={{position: 'absolute', top: top + 8, left: 16, right: 16}}>
          <ModeToggle mode={mode} onChange={setMode} />
        </View>
      )}
    </View>
  );
}
