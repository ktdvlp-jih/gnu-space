import {useEffect, useState} from 'react';
import {NativeModules, Platform} from 'react-native';

export interface SensorData {
  /** 뒤 카메라가 바라보는 방향(진북 기준 0~360, 시계방향). 눕히면 휴대폰 위쪽 방향. valid 가 false 면 의미 없다. */
  azimuth: number;
  pitch: number;
  roll: number;
  /** 센서 값을 한 번이라도 받았는가. false 인 동안의 azimuth(0)를 북쪽으로 쓰면 안 된다. */
  valid?: boolean;
  /** 나침반 방향(휴대폰 위쪽, 0~360). iOS 진북(없으면 자북)·Android 자북. 나침반이 없으면(시뮬레이터) -1 또는 없음 */
  heading?: number;
}

interface ARModuleInterface {
  getSensorData(): Promise<SensorData>;
  isARSupported(): Promise<boolean>;
  /** 편각(자북 → 진북) 계산용 위치. Android 만 사용(iOS 는 CLHeading 으로 구한다). 구버전 빌드에는 없을 수 있다. */
  setLocation?(latitude: number, longitude: number): void;
}

/** 센서 값을 묻는 주기(ms). AR 라벨이 0.1초마다 그동안의 방위를 평균하므로 그 안에 여러 값이 들어오게 한다. */
export const SENSOR_POLL_MS = 50;

const NativeAR: ARModuleInterface | undefined = NativeModules.GSCARModule;

/**
 * 디바이스 센서 / ARCore·ARKit 브리지.
 * location 을 주면 그 위치의 편각으로 자북을 진북으로 바꾼다(건물 방위는 진북 기준이다).
 */
export function useSensors(enabled = true, location?: {latitude: number; longitude: number} | null) {
  const [data, setData] = useState<SensorData>({azimuth: 0, pitch: 0, roll: 0, valid: false});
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
    }, SENSOR_POLL_MS);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [enabled]);

  // 편각은 위치가 크게 바뀔 때만 다시 계산하면 된다(0.01° ≈ 1km)
  const latKey = location ? Math.round(location.latitude * 100) : null;
  const lonKey = location ? Math.round(location.longitude * 100) : null;
  useEffect(() => {
    if (enabled && latKey !== null && lonKey !== null) {
      NativeAR?.setLocation?.(latKey / 100, lonKey / 100);
    }
  }, [enabled, latKey, lonKey]);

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
