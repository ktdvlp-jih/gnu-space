import {useEffect, useState} from 'react';
import Geolocation from '@react-native-community/geolocation';

export function useUserLocation(watch = false) {
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (watch) {
      const watchId = Geolocation.watchPosition(
        pos => {
          setLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        err => setError(err.message),
        {enableHighAccuracy: true, distanceFilter: 5},
      );
      return () => Geolocation.clearWatch(watchId);
    }

    Geolocation.getCurrentPosition(
      pos => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      err => setError(err.message),
      {enableHighAccuracy: true},
    );
  }, [watch]);

  return {location, error};
}
