import React, {useMemo} from 'react';
import {
  ActivityIndicator,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE} from 'react-native-maps';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import type {CompositeNavigationProp} from '@react-navigation/native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useBuildings} from '../hooks/useBuildings';
import {useUserLocation} from '../hooks/useUserLocation';
import type {MainTabParamList, RootStackParamList} from '../navigation/types';

const GNU_CAMPUS = {
  latitude: 35.1532,
  longitude: 128.0986,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Explore'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function MapScreen() {
  const navigation = useNavigation<Nav>();
  const {data: buildings, isLoading, isError, refetch} = useBuildings();
  const {location} = useUserLocation();

  const initialRegion = useMemo(
    () =>
      location
        ? {...location, latitudeDelta: 0.008, longitudeDelta: 0.008}
        : GNU_CAMPUS,
    [location],
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  if (isError) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-[16px] text-[#c00] mb-2">건물 목록을 불러오지 못했습니다.</Text>
        <Text className="text-[13px] text-[#888] mb-4">API_BASE_URL / Backend(:8080) 확인</Text>
        <TouchableOpacity className="bg-[#0066cc] px-4 py-2.5 rounded-lg" onPress={() => refetch()}>
          <Text className="text-white font-semibold">다시 시도</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <MapView
      style={{flex: 1}} // 서드파티 컴포넌트는 className 대신 style 사용
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      initialRegion={initialRegion}
      showsUserLocation
      showsMyLocationButton>
      {(buildings ?? []).map(b => (
        <Marker
          key={b.id}
          coordinate={{latitude: b.latitude, longitude: b.longitude}}
          title={b.name}
          description={b.college ?? undefined}
          onCalloutPress={() =>
            navigation.navigate('BuildingDetail', {buildingId: b.id})
          }
        />
      ))}
    </MapView>
  );
}
