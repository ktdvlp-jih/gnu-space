import React from 'react';
import {Text, View} from 'react-native';
import {attribution, hasFloorInfo} from '../lib/floorInfo';
import type {BuildingFloorInfo} from '../types/building';

interface Props {
  info: BuildingFloorInfo | undefined;
}

/** 건물 상세의 "층별 안내" — 층마다 어떤 시설이 있는지 목록으로 보여 준다(도면이 아니다). */
export function FloorInfoSection({info}: Props) {
  if (!hasFloorInfo(info)) {
    return null;
  }
  return (
    <View className="mt-5">
      <Text className="text-[16px] font-semibold mb-2">층별 안내</Text>
      {info.note ? <Text className="text-[13px] text-[#555] mb-2">{info.note}</Text> : null}
      {info.floors.map(f => (
        <View key={f.label} className="flex-row py-2 border-b-[0.5px] border-b-[#eee]">
          <Text className="w-[84px] text-[14px] font-semibold text-[#0066cc]">{f.label}</Text>
          <Text className="flex-1 text-[14px] text-[#222] leading-5">{f.items.join(' · ')}</Text>
        </View>
      ))}
      <Text className="text-[11px] text-[#999] mt-2">{attribution(info)}</Text>
    </View>
  );
}
