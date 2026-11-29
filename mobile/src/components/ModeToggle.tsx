import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import type {ExploreMode} from '../store/useAppStore';

interface Props {
  mode: ExploreMode;
  onChange: (mode: ExploreMode) => void;
}

const OPTIONS: {mode: ExploreMode; label: string}[] = [
  {mode: 'map', label: '위치 기반'},
  {mode: 'ar', label: 'AR 현장'},
  {mode: 'ar-virtual', label: 'AR 가상'},
];

/** 위치 기반(지도) ↔ AR 현장(카메라) ↔ AR 가상(원격 체험) 전환 토글 */
export function ModeToggle({mode, onChange}: Props) {
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {OPTIONS.map(o => {
        const selected = o.mode === mode;
        return (
          <TouchableOpacity
            key={o.mode}
            style={[styles.item, selected && styles.itemOn]}
            accessibilityRole="tab"
            accessibilityState={{selected}}
            onPress={() => !selected && onChange(o.mode)}>
            <Text style={[styles.label, selected && styles.labelOn]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    margin: 8,
    padding: 3,
    borderRadius: 10,
    backgroundColor: '#e9edf2',
  },
  item: {flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center'},
  itemOn: {backgroundColor: '#0066cc'},
  label: {fontSize: 14, fontWeight: '600', color: '#445'},
  labelOn: {color: '#fff'},
});
