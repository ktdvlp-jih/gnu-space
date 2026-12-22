import {useEffect, useState} from 'react';
import {NativeModules, Platform} from 'react-native';

export interface SensorData {
  azimuth: number;
  pitch: number;
  roll: number;
  /** 나침반 방향(휴대폰 위쪽, 0~360). iOS 진북(없으면 자북)·Android 자북. 나침반이 없으면(시뮬레이터) -1 또는 없음 */
  heading?: number;
}

interface ARModuleInterface {
  getSensorData(): Promise<SensorData>;
  isARSupported(): Promise<boolean>;
}

const NativeAR: ARModuleInterface | undefined = NativeModules.GSCARModule;

/** 디바이스 센서 / ARCore·ARKit 브리지 */
export function useSensors(enabled = true) {
  const [data, setData] = useState<SensorData>({azimuth: 0, pitch: 0, roll: 0});
  // 첫 센서값이 오기 전의 0° 는 실제 방위가 아니다. 한 번만 하는 방위 보정에 쓰지 않도록 구분한다.
  const [ready, setReady] = useState(false);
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
          if (mounted) {
            setData(sensor);
            setReady(true);
          }
        }
      } catch {
        // 네이티브 모듈 미연결 시 fallback
      }
    }, 200);

    return () => {
      mounted = false;
      clearInterval(interval);
      setReady(false); // 다시 켜면 새 값이 올 때까지 이전 방위를 쓰지 않는다
    };
  }, [enabled]);

  return {sensor: data, ready, arSupported, platform: Platform.OS};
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
