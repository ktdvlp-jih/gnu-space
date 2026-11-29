import {useEffect, useState} from 'react';
import Geolocation from '@react-native-community/geolocation';

export function useUserLocation(watch = false, enabled = true) {
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return; // 세션 비활성(백그라운드·다른 탭) — 위치 요청·watch 를 시작하지 않는다
    }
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
  }, [watch, enabled]);

  return {location, error};
}
