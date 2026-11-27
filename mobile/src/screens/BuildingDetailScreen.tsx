import React from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useBuilding} from '../hooks/useBuildings';
import type {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'BuildingDetail'>;

export function BuildingDetailScreen({route, navigation}: Props) {
  const {buildingId} = route.params;
  const {data: building, isLoading, isError, refetch} = useBuilding(buildingId);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0066cc" />
      </View>
    );
  }

  if (isError || !building) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>건물 정보를 불러오지 못했습니다.</Text>
        <TouchableOpacity style={styles.button} onPress={() => refetch()}>
          <Text style={styles.buttonText}>다시 시도</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>{building.name}</Text>
      <Text style={styles.subtitle}>
        {building.college} · {building.legacyBuildNum}동
        {building.wifi ? ' · Wi-Fi' : ''}
      </Text>
      {building.description ? (
        <Text style={styles.description}>{building.description}</Text>
      ) : null}

      <Text style={styles.section}>학과 / 호실</Text>
      {building.departments.length === 0 ? (
        <Text style={styles.empty}>등록된 학과 정보가 없습니다.</Text>
      ) : (
        building.departments.map(d => (
          <View key={d.id} style={styles.deptRow}>
            <Text style={styles.deptText}>
              {building.legacyBuildNum}동 {d.roomNumber}호 {d.deptName}
            </Text>
            {d.webPage ? (
              <TouchableOpacity onPress={() => Linking.openURL(d.webPage!)}>
                <Text style={styles.link}>홈페이지</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ))
      )}

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate('FloorMap', {buildingId})}>
        <Text style={styles.buttonText}>층별 내부 지도</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, padding: 16, backgroundColor: '#fff'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 22, fontWeight: '700', color: '#111'},
  subtitle: {fontSize: 14, color: '#666', marginTop: 6},
  description: {fontSize: 14, color: '#333', marginTop: 12},
  section: {fontSize: 16, fontWeight: '600', marginTop: 20, marginBottom: 8},
  empty: {color: '#888'},
  deptRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  deptText: {fontSize: 14, color: '#222'},
  link: {color: '#0066cc', marginTop: 4, fontSize: 13},
  button: {
    marginTop: 24,
    backgroundColor: '#0066cc',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {color: '#fff', fontWeight: '600', fontSize: 16},
});
