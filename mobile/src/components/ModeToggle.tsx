import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import type {ExploreMode} from '../store/useAppStore';

interface Props {
  mode: ExploreMode;
  onChange: (mode: ExploreMode) => void;
}

const OPTIONS: {mode: ExploreMode; label: string}[] = [
  {mode: 'map', label: '위치 기반'},
  {mode: 'ar', label: 'AR 현장'},
  {mode: 'ar-virtual', label: 'AR 가상'},
];

/** 위치 기반(지도) ↔ AR 현장(카메라) ↔ AR 가상(원격 체험) 전환 토글 */
export function ModeToggle({mode, onChange}: Props) {
  return (
    <View className="flex-row m-2 p-[3px] rounded-[10px] bg-[#e9edf2]" accessibilityRole="tablist">
      {OPTIONS.map(o => {
        const selected = o.mode === mode;
        return (
          <TouchableOpacity
            key={o.mode}
            className={`flex-1 py-2 rounded-lg items-center ${selected ? 'bg-[#0066cc]' : ''}`}
            accessibilityRole="tab"
            accessibilityState={{selected}}
            onPress={() => !selected && onChange(o.mode)}>
            <Text className={`text-[14px] font-semibold ${selected ? 'text-white' : 'text-[#445]'}`}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
