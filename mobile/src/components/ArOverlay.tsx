import React from 'react';
import {ActivityIndicator, Dimensions, StyleSheet, Text, View} from 'react-native';
import type {OverlayMarker} from '../lib/arOverlay';

interface Props {
  markers: OverlayMarker[];
  loading?: boolean;
}

/** 방위각 기반 건물 마커 레이어(카메라 AR·가상 현장 공용). */
export function ArOverlay({markers, loading}: Props) {
  const screenWidth = Dimensions.get('window').width;
  if (loading) {
    return <ActivityIndicator style={styles.loader} color="#fff" />;
  }
  return (
    <>
      {markers.map(b => (
        <View
          key={b.id}
          style={[
            styles.marker,
            {
              left: Math.max(8, Math.min(screenWidth - 120, b.x - 60)),
              top: `${40 + b.row * 9}%`,
              backgroundColor: b.color + 'B3',
            },
          ]}>
          <Text style={styles.markerText}>{b.name}</Text>
          <Text style={styles.distance}>{Math.round(b.distanceMeters)}m</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  loader: {position: 'absolute', top: '50%', alignSelf: 'center'},
  marker: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    minWidth: 80,
  },
  markerText: {color: '#fff', fontWeight: '700', fontSize: 13},
  distance: {color: '#fff', fontSize: 11, marginTop: 2},
});
