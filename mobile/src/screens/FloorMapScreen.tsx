import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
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
        <>
          <FlatList
            horizontal
            data={floors}
            keyExtractor={item => String(item.id)}
            style={styles.floorList}
            renderItem={({item}) => {
              const selected = active?.id === item.id;
              return (
                <Text
                  style={[styles.floorChip, selected && styles.floorChipOn]}
                  onPress={() => setSelectedFloor(item.floor)}>
                  {item.floor}층
                </Text>
              );
            }}
          />
          {active && isHttpUrl(active.mapPath) ? (
            <Image
              source={{uri: active.mapPath}}
              style={styles.mapImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.floorCard}>
              <Text style={styles.floorLabel}>{active?.floor}층</Text>
              <Text style={styles.path}>
                {active?.mapPath ?? '지도 이미지 URL 없음 (레거시 로컬 경로)'}
              </Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: 16, backgroundColor: '#fff'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 18, fontWeight: '700', marginBottom: 12},
  empty: {color: '#888', marginTop: 8},
  floorList: {maxHeight: 44, marginBottom: 12},
  floorChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 16,
    backgroundColor: '#e8eef5',
    overflow: 'hidden',
    fontWeight: '600',
    color: '#333',
  },
  floorChipOn: {backgroundColor: '#0066cc', color: '#fff'},
  mapImage: {flex: 1, width: '100%', backgroundColor: '#f0f0f0'},
  floorCard: {
    padding: 14,
    backgroundColor: '#f5f7fa',
    borderRadius: 8,
  },
  floorLabel: {fontSize: 16, fontWeight: '600'},
  path: {fontSize: 13, color: '#666', marginTop: 4},
});
