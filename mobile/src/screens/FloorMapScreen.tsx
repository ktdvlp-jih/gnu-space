import React from 'react';
import {ActivityIndicator, FlatList, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useBuilding, useFloorMaps} from '../hooks/useBuildings';
import type {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'FloorMap'>;

export function FloorMapScreen({route}: Props) {
  const {buildingId} = route.params;
  const {data: building} = useBuilding(buildingId);
  const {data: floors, isLoading} = useFloorMaps(buildingId);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{building?.name ?? '건물'} 내부 지도</Text>
      {(floors ?? []).length === 0 ? (
        <Text style={styles.empty}>등록된 층별 지도가 없습니다.</Text>
      ) : (
        <FlatList
          data={floors}
          keyExtractor={item => String(item.id)}
          renderItem={({item}) => (
            <View style={styles.floorCard}>
              <Text style={styles.floorLabel}>{item.floor}층</Text>
              <Text style={styles.path}>{item.mapPath ?? '지도 데이터 준비 중'}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: 16, backgroundColor: '#fff'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 18, fontWeight: '700', marginBottom: 12},
  empty: {color: '#888', marginTop: 8},
  floorCard: {
    padding: 14,
    marginBottom: 10,
    backgroundColor: '#f5f7fa',
    borderRadius: 8,
  },
  floorLabel: {fontSize: 16, fontWeight: '600'},
  path: {fontSize: 13, color: '#666', marginTop: 4},
});
