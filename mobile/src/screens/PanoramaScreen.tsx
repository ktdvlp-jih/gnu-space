import React, {useCallback, useState} from 'react';
import {ActivityIndicator, Text, TouchableOpacity, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {PanoramaView} from '../components/PanoramaView';
import {useBuilding} from '../hooks/useBuildings';
import type {RootStackParamList} from '../navigation/types';
import {useAppStore} from '../store/useAppStore';

type Props = NativeStackScreenProps<RootStackParamList, 'Panorama'>;

/**
 * 건물 위치의 네이버 거리뷰. 약관(Maps 서비스 이용약관) 준수 사항:
 *  - 결과 데이터를 저장하지 않는다(WebView 가 열 때마다 네이버에서 직접 불러온다).
 *  - 이용 정보가 네이버에 제공될 수 있음을 이용자에게 알리고 동의를 받은 뒤에만 로드한다.
 *  - 네이버 로고·표시를 가리지 않는다(거리뷰 화면 자체를 그대로 표시, 하단에 출처 문구만 추가).
 * 거리뷰가 없는 위치(커버리지 없음)나 오류는 안내 문구로 대체한다.
 */
export function PanoramaScreen({route, navigation}: Props) {
  const {buildingId} = route.params;
  const {data: building, isLoading} = useBuilding(buildingId);
  const consent = useAppStore(s => s.panoramaConsent);
  const setConsent = useAppStore(s => s.setPanoramaConsent);
  const [unavailable, setUnavailable] = useState<string | null>(null);

  const onUnavailable = useCallback((reason: 'authFailed' | 'noCoverage' | 'error') => {
    setUnavailable(
      reason === 'noCoverage'
        ? '이 위치에는 거리뷰가 없습니다.'
        : reason === 'authFailed'
        ? '지도 서비스 인증에 실패했습니다.'
        : '거리뷰를 불러오지 못했습니다.',
    );
  }, []);

  if (isLoading || !building) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  if (!consent) {
    return (
      <View className="flex-1 p-4 bg-white justify-center">
        <Text className="text-[18px] font-bold text-[#111]">거리뷰 이용 안내</Text>
        <Text className="text-[14px] text-[#333] mt-3 leading-5">
          거리뷰는 네이버 지도 서비스를 통해 제공됩니다. 거리뷰를 보는 동안 기기·이용 정보 등이
          네이버에 제공되고 보관·활용될 수 있습니다. 동의하시면 거리뷰를 표시합니다.
        </Text>
        <TouchableOpacity
          className="mt-6 bg-[#0066cc] p-3.5 rounded-lg items-center"
          onPress={() => setConsent(true)}
          accessibilityRole="button">
          <Text className="text-white font-semibold text-[16px]">동의하고 보기</Text>
        </TouchableOpacity>
        <TouchableOpacity
          className="mt-2.5 p-3.5 rounded-lg items-center"
          onPress={() => navigation.goBack()}
          accessibilityRole="button">
          <Text className="text-[#666] text-[15px]">취소</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (unavailable) {
    return (
      <View className="flex-1 items-center justify-center p-6 bg-white">
        <Text className="text-[16px] text-[#333]">{building.name}</Text>
        <Text className="text-[14px] text-[#888] mt-2">{unavailable}</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <View className="flex-1">
        <PanoramaView
          latitude={building.latitude}
          longitude={building.longitude}
          onAzimuth={() => {}}
          onUnavailable={onUnavailable}
        />
      </View>
      <Text className="text-[11px] text-[#aaa] text-center py-1.5">
        {building.name} · 거리뷰 제공: NAVER
      </Text>
    </View>
  );
}
