import {useEffect, useState} from 'react';
import {NativeModules, Platform} from 'react-native';

export interface SensorData {
  azimuth: number;
  pitch: number;
  roll: number;
}

interface ARModuleInterface {
  getSensorData(): Promise<SensorData>;
  isARSupported(): Promise<boolean>;
}

const NativeAR: ARModuleInterface | undefined = NativeModules.GSCARModule;

/** 디바이스 센서 / ARCore·ARKit 브리지 */
export function useSensors(enabled = true) {
  const [data, setData] = useState<SensorData>({azimuth: 0, pitch: 0, roll: 0});
  const [arSupported, setArSupported] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let mounted = true;

    NativeAR?.isARSupported().then(supported => {
      if (mounted) setArSupported(supported);
    });

    const interval = setInterval(async () => {
      try {
        if (NativeAR) {
          const sensor = await NativeAR.getSensorData();
          if (mounted) setData(sensor);
        }
      } catch {
        // 네이티브 모듈 미연결 시 fallback
      }
    }, 200);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [enabled]);

  return {sensor: data, arSupported, platform: Platform.OS};
}

/** legacy BuildView.java 방위각·거리 기반 오버레이 좌표 계산 */
export function calcOverlayPosition(
  userAzimuth: number,
  buildingBearing: number,
  screenWidth: number,
): number {
  const diff = ((buildingBearing - userAzimuth + 540) % 360) - 180;
  const xStep = screenWidth / 75;
  return screenWidth / 2 + diff * xStep * 0.5;
}

export function bearingDegrees(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
