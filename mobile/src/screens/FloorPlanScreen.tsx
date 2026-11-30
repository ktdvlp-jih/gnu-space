import React, {useMemo, useState} from 'react';
import {ActivityIndicator, ScrollView, Text, TouchableOpacity, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {FloorPlanView} from '../components/FloorPlanView';
import {useBuilding, useFloorPlans} from '../hooks/useBuildings';
import {
  CONFIDENCE_LABELS,
  findRoom,
  initialFloor,
  ROOM_COLORS,
  ROOM_TYPE_LABELS,
} from '../lib/floorPlan';
import type {RootStackParamList} from '../navigation/types';
import type {PlanRoom, PlanRoomType} from '../types/building';

type Props = NativeStackScreenProps<RootStackParamList, 'FloorPlan'>;

/**
 * 건물 내부 층별 도식. 호실 번호로 들어오면 그 층을 열고 방을 강조한다.
 * 도식은 실제 도면이 아니다 — 방 목록만 근거 자료를 따르고 위치·크기는 임의이며, 방마다 출처·신뢰도를 보여 준다.
 */
export function FloorPlanScreen({route}: Props) {
  const {buildingId, roomNumber} = route.params;
  const {data: building} = useBuilding(buildingId);
  const {data: plans, isLoading} = useFloorPlans(buildingId);
  const [picked, setPicked] = useState<number | null>(null);
  const [selected, setSelected] = useState<PlanRoom | null>(null);

  const list = useMemo(() => plans ?? [], [plans]);
  const floor = picked ?? initialFloor(list, roomNumber);
  const active = list.find(p => p.floor === floor) ?? null;
  const highlight = roomNumber != null ? findRoom(list, roomNumber) : null;
  const shownRoom = selected ?? (highlight && highlight.floor === floor ? highlight.room : null);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  if (!active) {
    return (
      <View className="flex-1 items-center justify-center p-6 bg-white">
        <Text className="text-[16px] text-[#333]">{building?.name ?? '건물'}</Text>
        <Text className="text-[14px] text-[#888] mt-2 text-center">
          아직 등록된 층별 도식이 없습니다.
        </Text>
      </View>
    );
  }

  const types = Array.from(new Set(active.layout.rooms.map(r => r.type))) as PlanRoomType[];

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="p-4">
      <Text className="text-[18px] font-bold text-[#111]">{building?.name ?? '건물'} 층별 도식</Text>

      <View className="flex-row mt-3 mb-2">
        {list.map(p => (
          <TouchableOpacity
            key={p.floor}
            accessibilityRole="button"
            accessibilityState={{selected: p.floor === floor}}
            onPress={() => {
              setPicked(p.floor);
              setSelected(null);
            }}
            className={`px-3.5 py-2 mr-2 rounded-2xl ${
              p.floor === floor ? 'bg-[#0066cc]' : 'bg-[#e8eef5]'
            }`}>
            <Text className={`font-semibold ${p.floor === floor ? 'text-white' : 'text-[#333]'}`}>
              {p.floor}층
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View className="bg-[#fff6e0] rounded-lg p-2.5 mb-3">
        <Text className="text-[12px] text-[#6b5200]">
          {active.layout.note ?? '도식입니다. 실제 배치와 다를 수 있습니다.'}
        </Text>
      </View>

      <FloorPlanView
        layout={active.layout}
        selectedId={shownRoom?.id ?? null}
        onSelect={setSelected}
      />

      <View className="flex-row flex-wrap mt-3">
        {types.map(t => (
          <View key={t} className="flex-row items-center mr-3 mb-1">
            <View className="w-3 h-3 rounded-sm mr-1.5" style={{backgroundColor: ROOM_COLORS[t]}} />
            <Text className="text-[12px] text-[#555]">{ROOM_TYPE_LABELS[t]}</Text>
          </View>
        ))}
        <Text className="text-[12px] text-[#888] mb-1">· 점선 = 신뢰도 낮음(확인 필요)</Text>
      </View>

      {shownRoom ? (
        <View className="mt-3 bg-[#f5f7fa] rounded-lg p-3">
          <Text className="text-[16px] font-semibold text-[#111]">{shownRoom.label}</Text>
          <Text className="text-[13px] text-[#333] mt-1.5">{shownRoom.detail}</Text>
          <Text className="text-[12px] text-[#666] mt-2">출처: {shownRoom.source}</Text>
          <Text className="text-[12px] text-[#666] mt-0.5">
            신뢰도: {CONFIDENCE_LABELS[shownRoom.confidence]}
          </Text>
        </View>
      ) : (
        <Text className="text-[13px] text-[#999] mt-3">방을 누르면 설명과 출처가 표시됩니다.</Text>
      )}
    </ScrollView>
  );
}
