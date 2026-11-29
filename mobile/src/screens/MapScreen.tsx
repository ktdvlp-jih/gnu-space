import React, {useMemo} from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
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
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>건물 목록을 불러오지 못했습니다.</Text>
        <Text style={styles.hint}>API_BASE_URL / Backend(:8080) 확인</Text>
        <TouchableOpacity style={styles.retry} onPress={() => refetch()}>
          <Text style={styles.retryText}>다시 시도</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <MapView
      style={styles.map}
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

const styles = StyleSheet.create({
  map: {flex: 1},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24},
  error: {fontSize: 16, color: '#c00', marginBottom: 8},
  hint: {fontSize: 13, color: '#888', marginBottom: 16},
  retry: {
    backgroundColor: '#0066cc',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: {color: '#fff', fontWeight: '600'},
});
