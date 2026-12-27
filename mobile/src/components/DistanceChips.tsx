import React from 'react';
import {TouchableOpacity} from 'react-native';
import {DISTANCE_OPTIONS} from '../config/ar';
import {colors, radius} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';

interface Props {
  value: number;
  onChange: (meters: number) => void;
  top?: number;
}

const PAD = 4;
const ITEM_H = 44;
/** 묶음 전체 높이(px) — 아래에 다른 컨트롤(FovControl)을 붙일 때 쓴다 */
export const DISTANCE_CHIPS_HEIGHT = PAD * 2 + ITEM_H * DISTANCE_OPTIONS.length + PAD * (DISTANCE_OPTIONS.length - 1);

/** AR 라벨 거리 상한 선택(50 / 100 / 200m) — 왼쪽에 세로로 떠 있는 유리 묶음 */
export function DistanceChips({value, onChange, top = 56}: Props) {
  return (
    <Glass radius={24} style={{position: 'absolute', left: 16, top, padding: PAD, gap: PAD}}>
      {DISTANCE_OPTIONS.map(m => {
        const on = value === m;
        return (
          <TouchableOpacity
            key={m}
            onPress={() => onChange(m)}
            accessibilityRole="button"
            accessibilityLabel={`라벨 거리 ${m}미터`}
            accessibilityState={{selected: on}}
            style={{width: 64, height: ITEM_H, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : 'transparent'}}>
            <AppText weight={on ? 'extrabold' : 'semibold'} size={13} color={on ? '#fff' : colors.text}>
              {m}m
            </AppText>
          </TouchableOpacity>
        );
      })}
    </Glass>
  );
}
