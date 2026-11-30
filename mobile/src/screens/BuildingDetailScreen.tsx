import React from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {NAVER_PANORAMA_ENABLED} from '../config/naver';
import {FloorInfoSection} from '../components/FloorInfoSection';
import {useBuilding, useFloorInfo} from '../hooks/useBuildings';
import type {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'BuildingDetail'>;

export function BuildingDetailScreen({route, navigation}: Props) {
  const {buildingId} = route.params;
  const {data: building, isLoading, isError, refetch} = useBuilding(buildingId);
  const {data: floorInfo} = useFloorInfo(buildingId);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  if (isError || !building) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-[#888]">건물 정보를 불러오지 못했습니다.</Text>
        <TouchableOpacity className="mt-6 bg-[#0066cc] p-3.5 rounded-lg items-center" onPress={() => refetch()}>
          <Text className="text-white font-semibold text-[16px]">다시 시도</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 p-4 bg-white">
      <Text className="text-[22px] font-bold text-[#111]">{building.name}</Text>
      <Text className="text-[14px] text-[#666] mt-1.5">
        {building.college} · {building.legacyBuildNum}동
        {building.wifi ? ' · Wi-Fi' : ''}
      </Text>
      {building.description ? (
        <Text className="text-[14px] text-[#333] mt-3">{building.description}</Text>
      ) : null}

      <Text className="text-[16px] font-semibold mt-5 mb-2">학과 / 호실</Text>
      {building.departments.length === 0 ? (
        <Text className="text-[#888]">등록된 학과 정보가 없습니다.</Text>
      ) : (
        building.departments.map(d => (
          <View key={d.id} className="py-2.5 border-b-[0.5px] border-b-[#eee]">
            <TouchableOpacity
              disabled={d.roomNumber == null}
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('FloorPlan', {
                  buildingId,
                  roomNumber: d.roomNumber ?? undefined,
                })
              }>
              <Text className="text-[14px] text-[#222]">
                {building.legacyBuildNum}동 {d.roomNumber}호 {d.deptName}
                {d.roomNumber != null ? '  ›' : ''}
              </Text>
            </TouchableOpacity>
            {d.webPage ? (
              <TouchableOpacity onPress={() => Linking.openURL(d.webPage!)}>
                <Text className="text-[#0066cc] mt-1 text-[13px]">홈페이지</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ))
      )}

      <FloorInfoSection info={floorInfo} />

      <TouchableOpacity
        className="mt-6 bg-[#0066cc] p-3.5 rounded-lg items-center"
        onPress={() => navigation.navigate('FloorMap', {buildingId})}>
        <Text className="text-white font-semibold text-[16px]">층별 내부 지도</Text>
      </TouchableOpacity>

      <TouchableOpacity
        className="mt-3 bg-[#0066cc] p-3.5 rounded-lg items-center"
        onPress={() => navigation.navigate('FloorPlan', {buildingId})}>
        <Text className="text-white font-semibold text-[16px]">층별 도식 보기</Text>
      </TouchableOpacity>

      {NAVER_PANORAMA_ENABLED ? (
        <TouchableOpacity
          className="mt-3 border border-[#0066cc] p-3.5 rounded-lg items-center"
          onPress={() => navigation.navigate('Panorama', {buildingId})}>
          <Text className="text-[#0066cc] font-semibold text-[16px]">거리뷰로 보기</Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
}
