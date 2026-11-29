import {bearingDegrees, calcOverlayPosition} from '../hooks/useSensors';
import type {NearbyBuilding} from '../types/building';

const COLLEGE_COLORS: Record<string, string> = {
  본부: '#2196F3',
  약학대학: '#9C27B0',
  자연과학대학: '#4CAF50',
  인문대학: '#FF9800',
  법과대학: '#795548',
  경영대학: '#E91E63',
  사회과학대학: '#00BCD4',
  기숙사: '#607D8B',
};

/** 상태바용 문구: 좌표가 속한 건물(근사 외곽). 없으면 null */
export function containingLabel(
  containing: {name: string; footprintSource: string | null}[] | undefined,
): string | null {
  const first = containing?.[0];
  if (!first) {
    return null;
  }
  return first.footprintSource === 'approx-buffer-20m'
    ? `${first.name} 부근`
    : `${first.name} 내부`;
}

export interface OverlayMarker extends NearbyBuilding {
  /** 화면 가로 중심 좌표(px) */
  x: number;
  color: string;
  /** 가로로 겹칠 때 쌓는 줄 번호(0 = 기본 줄) */
  row: number;
}

/** 마커 폭(px). ArOverlay 의 minWidth·좌우 여백과 맞춘다. */
export const MARKER_WIDTH = 120;

/**
 * 현재(또는 가상) 위치·방위각에서 주변 건물 마커의 화면 좌표를 계산한다.
 * 실제 AR 과 가상 현장 모드가 같은 계산을 쓴다.
 */
export function computeOverlays(
  position: {latitude: number; longitude: number} | null | undefined,
  nearby: NearbyBuilding[] | undefined,
  azimuth: number,
  screenWidth: number,
): OverlayMarker[] {
  if (!position || !nearby) {
    return [];
  }
  const placed = nearby.map(b => {
    const bearing = bearingDegrees(
      position.latitude,
      position.longitude,
      b.latitude,
      b.longitude,
    );
    return {
      ...b,
      x: calcOverlayPosition(azimuth, bearing, screenWidth),
      color: COLLEGE_COLORS[b.college ?? ''] ?? '#4CAF50',
      row: 0,
    };
  });
  return assignRows(placed);
}

/** 가로로 겹치는 마커를 위/아래 줄로 분산한다(가까운 건물이 먼저 기본 줄을 차지). */
function assignRows(markers: OverlayMarker[]): OverlayMarker[] {
  const byDistance = [...markers].sort((a, b) => a.distanceMeters - b.distanceMeters);
  const rows: OverlayMarker[][] = [];
  for (const m of byDistance) {
    let r = 0;
    while (rows[r]?.some(o => Math.abs(o.x - m.x) < MARKER_WIDTH)) {
      r += 1;
    }
    (rows[r] ??= []).push(m);
    m.row = r;
  }
  return markers;
}
