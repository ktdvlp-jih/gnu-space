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

/** AR 라벨 거리 상한 선택(50 / 100 / 200m) — 왼쪽에 세로로 떠 있는 유리 묶음 */
export function DistanceChips({value, onChange, top = 56}: Props) {
  return (
    <Glass radius={24} style={{position: 'absolute', left: 16, top, padding: 4, gap: 4}}>
      {DISTANCE_OPTIONS.map(m => {
        const on = value === m;
        return (
          <TouchableOpacity
            key={m}
            onPress={() => onChange(m)}
            accessibilityRole="button"
            accessibilityLabel={`라벨 거리 ${m}미터`}
            accessibilityState={{selected: on}}
            style={{width: 64, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : 'transparent'}}>
            <AppText weight={on ? 'extrabold' : 'semibold'} size={13} color={on ? '#fff' : colors.text}>
              {m}m
            </AppText>
          </TouchableOpacity>
        );
      })}
    </Glass>
  );
}
