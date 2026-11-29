import React from 'react';
import {Text, TouchableOpacity} from 'react-native';
import type {BuildingSummary} from '../types/building';

interface Props {
  building: BuildingSummary;
  onPress: () => void;
}

// Uniwind(Tailwind 4) 전환의 첫 컴포넌트. 나머지 화면은 StyleSheet 를 유지하고 점진 전환한다.
// 값은 기존 StyleSheet 와 동일하다: padding 16, 0.5px 하단 선 #ddd, 16/600 #111, 13 #666.
export function BuildingListItem({building, onPress}: Props) {
  return (
    <TouchableOpacity
      className="p-4 border-b-[0.5px] border-b-[#ddd]"
      onPress={onPress}>
      <Text className="text-base font-semibold text-[#111]">{building.name}</Text>
      <Text className="mt-1 text-[13px] text-[#666]">
        {building.legacyBuildNum}동 · {building.college ?? '기타'}
      </Text>
    </TouchableOpacity>
  );
}
