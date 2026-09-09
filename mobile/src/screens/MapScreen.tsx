import React, {useMemo} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE} from 'react-native-maps';
import {useBuildings} from '../hooks/useBuildings';
import {useUserLocation} from '../hooks/useUserLocation';

const GNU_CAMPUS = {
  latitude: 35.1532,
  longitude: 128.0986,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

export function MapScreen() {
  const {data: buildings, isLoading} = useBuildings();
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

  return (
    <MapView
      style={styles.map}
      provider={PROVIDER_GOOGLE}
      initialRegion={initialRegion}
      showsUserLocation
      showsMyLocationButton>
      {(buildings ?? []).map(b => (
        <Marker
          key={b.id}
          coordinate={{latitude: b.latitude, longitude: b.longitude}}
          title={b.name}
          description={b.college ?? undefined}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {flex: 1},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
});
