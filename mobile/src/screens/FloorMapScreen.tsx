import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Text,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useBuilding, useFloorMaps} from '../hooks/useBuildings';
import type {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'FloorMap'>;

function isHttpUrl(path: string | null | undefined): path is string {
  return !!path && /^https?:\/\//i.test(path);
}

export function FloorMapScreen({route}: Props) {
  const {buildingId} = route.params;
  const {data: building} = useBuilding(buildingId);
  const {data: floors, isLoading} = useFloorMaps(buildingId);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);

  const active = useMemo(() => {
    if (!floors?.length) return null;
    if (selectedFloor != null) {
      return floors.find(f => f.floor === selectedFloor) ?? floors[0];
    }
    return floors[0];
  }, [floors, selectedFloor]);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  return (
    <View className="flex-1 p-4 bg-white">
      <Text className="text-[18px] font-bold mb-3">{building?.name ?? '건물'} 내부 지도</Text>
      {(floors ?? []).length === 0 ? (
        <Text className="text-[#888] mt-2">등록된 층별 지도가 없습니다.</Text>
      ) : (
        <>
          <FlatList
            horizontal
            data={floors}
            keyExtractor={item => String(item.id)}
            className="max-h-11 mb-3"
            renderItem={({item}) => {
              const selected = active?.id === item.id;
              return (
                <Text
                  className={`px-3.5 py-2 mr-2 rounded-2xl overflow-hidden font-semibold ${
                    selected ? 'bg-[#0066cc] text-white' : 'bg-[#e8eef5] text-[#333]'
                  }`}
                  onPress={() => setSelectedFloor(item.floor)}>
                  {item.floor}층
                </Text>
              );
            }}
          />
          {active && isHttpUrl(active.mapPath) ? (
            <Image
              source={{uri: active.mapPath}}
              className="flex-1 w-full bg-[#f0f0f0]"
              resizeMode="contain"
            />
          ) : (
            <View className="p-3.5 bg-[#f5f7fa] rounded-lg">
              <Text className="text-[16px] font-semibold">{active?.floor}층</Text>
              <Text className="text-[13px] text-[#666] mt-1">
                {active?.mapPath ?? '지도 이미지 URL 없음 (레거시 로컬 경로)'}
              </Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}
