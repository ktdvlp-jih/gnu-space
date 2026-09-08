import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import type {BuildingSummary} from '../types/building';

interface Props {
  building: BuildingSummary;
  onPress: () => void;
}

export function BuildingListItem({building, onPress}: Props) {
  return (
    <TouchableOpacity style={styles.item} onPress={onPress}>
      <Text style={styles.name}>{building.name}</Text>
      <Text style={styles.meta}>
        {building.legacyBuildNum}동 · {building.college ?? '기타'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  item: {
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ddd',
  },
  name: {fontSize: 16, fontWeight: '600', color: '#111'},
  meta: {fontSize: 13, color: '#666', marginTop: 4},
});
