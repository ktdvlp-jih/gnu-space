import React from 'react';
import {TouchableOpacity} from 'react-native';
import type {ExploreMode} from '../store/useAppStore';
import {colors, radius} from '../theme/tokens';
import {AppText} from '../ui/AppText';
import {Glass} from '../ui/Glass';

interface Props {
  mode: ExploreMode;
  onChange: (mode: ExploreMode) => void;
}

const OPTIONS: {mode: ExploreMode; label: string}[] = [
  {mode: 'map', label: '위치 기반'},
  {mode: 'ar', label: 'AR 현장'},
  {mode: 'ar-virtual', label: 'AR 가상'},
];

/** 위치 기반(지도) ↔ AR 현장(카메라) ↔ AR 가상(원격 체험) 전환 — 화면 위에 떠 있는 유리 세그먼트 */
export function ModeToggle({mode, onChange}: Props) {
  return (
    <Glass radius={radius.pill} style={{height: 52, padding: 4, flexDirection: 'row', gap: 4}} accessibilityRole="tablist">
      {OPTIONS.map(o => {
        const selected = o.mode === mode;
        return (
          <TouchableOpacity
            key={o.mode}
            style={{flex: 1, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.primary : 'transparent'}}
            accessibilityRole="tab"
            accessibilityState={{selected}}
            onPress={() => !selected && onChange(o.mode)}>
            <AppText weight={selected ? 'bold' : 'semibold'} size={14} color={selected ? '#fff' : colors.text}>
              {o.label}
            </AppText>
          </TouchableOpacity>
        );
      })}
    </Glass>
  );
}
