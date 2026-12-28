import React from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import {FOV_ADJUST_MAX, FOV_ADJUST_STEP} from '../config/ar';
import {colors, radius} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';

interface Props {
  /** 지금 라벨 계산에 쓰는 최종 가로 시야각(도, 자동값 + 보정) */
  fovDeg: number;
  /** 자동값에 더한 수동 보정(도) */
  adjust: number;
  onChange: (adjust: number) => void;
  top?: number;
}

const ITEM_H = 44;

/**
 * 시야각(FOV) 보정 — 라벨이 실제 건물보다 바깥/안쪽으로 밀려 보이면 시야를 넓히거나(+) 좁힌다(−).
 * 가운데 값을 누르면 자동값으로 돌아간다. DistanceChips 아래에 같은 모양으로 붙는다.
 */
export function FovControl({fovDeg, adjust, onChange, top = 56}: Props) {
  const canWiden = adjust < FOV_ADJUST_MAX;
  const canNarrow = adjust > -FOV_ADJUST_MAX;
  const caption = adjust === 0 ? '자동' : `${adjust > 0 ? '+' : ''}${adjust}°`;
  return (
    <Glass radius={24} style={[styles.box, {top}]}>
      <Step label="+" a11y="시야 넓히기" enabled={canWiden} onPress={() => onChange(Math.min(FOV_ADJUST_MAX, adjust + FOV_ADJUST_STEP))} />
      <TouchableOpacity
        onPress={() => onChange(0)}
        disabled={adjust === 0}
        accessibilityRole="button"
        accessibilityLabel={`시야각 ${Math.round(fovDeg)}도, ${adjust === 0 ? '자동' : `보정 ${adjust}도`}`}
        accessibilityHint={adjust === 0 ? undefined : '누르면 자동 시야각으로 돌아갑니다'}>
        <View style={styles.item}>
          <AppText weight="extrabold" size={13}>
            {`${Math.round(fovDeg)}°`}
          </AppText>
          <AppText weight="semibold" size={10} color={adjust === 0 ? colors.textSub : colors.primary}>
            {caption}
          </AppText>
        </View>
      </TouchableOpacity>
      <Step label="−" a11y="시야 좁히기" enabled={canNarrow} onPress={() => onChange(Math.max(-FOV_ADJUST_MAX, adjust - FOV_ADJUST_STEP))} />
    </Glass>
  );
}

function Step({label, a11y, enabled, onPress}: {label: string; a11y: string; enabled: boolean; onPress: () => void}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{disabled: !enabled}}
      style={[styles.item, styles.step, !enabled && styles.disabled]}>
      <AppText weight="extrabold" size={18}>
        {label}
      </AppText>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  box: {position: 'absolute', left: 16, padding: 4, gap: 4},
  item: {width: 64, height: ITEM_H, alignItems: 'center', justifyContent: 'center'},
  step: {borderRadius: radius.pill},
  disabled: {opacity: 0.35},
});
