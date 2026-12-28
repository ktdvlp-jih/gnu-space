import React from 'react';
import {StyleSheet, TouchableOpacity} from 'react-native';
import {EyeIcon, EyeOffIcon} from './icons';
import {colors} from '../theme/tokens';
import {Glass} from '../ui/Glass';

interface Props {
  hidden: boolean;
  onChange: (hidden: boolean) => void;
  top: number;
}

/** 버튼 높이(px) — 아래에 붙는 거리 칩 위치 계산용 */
export const AR_CONTROLS_TOGGLE_SIZE = 44;

/**
 * AR 화면 도구 숨기기/보이기. 숨기면 거리 칩·미니맵·상태 표시 등이 사라지고 이 버튼과 건물 라벨만 남는다 —
 * 화면 도구가 건물을 가리지 않게. 숨긴 상태는 AR 현장·AR 가상이 함께 쓴다(useAppStore.arControlsHidden).
 */
export function ArControlsToggle({hidden, onChange, top}: Props) {
  return (
    <Glass radius={999} style={[styles.box, {top}]}>
      <TouchableOpacity
        onPress={() => onChange(!hidden)}
        accessibilityRole="button"
        accessibilityLabel={hidden ? '화면 도구 보이기' : '화면 도구 숨기기'}
        accessibilityHint="거리 선택·지도·상태 표시를 숨기거나 다시 보여 줍니다"
        style={styles.button}>
        {hidden ? <EyeIcon color={colors.text} /> : <EyeOffIcon color={colors.text} />}
      </TouchableOpacity>
    </Glass>
  );
}

const styles = StyleSheet.create({
  box: {position: 'absolute', left: 16},
  button: {width: AR_CONTROLS_TOGGLE_SIZE, height: AR_CONTROLS_TOGGLE_SIZE, alignItems: 'center', justifyContent: 'center'},
});
