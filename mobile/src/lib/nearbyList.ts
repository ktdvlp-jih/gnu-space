import type {BuildingSummary, NearbyBuilding} from '../types/building';

export type NearbyChip = 'all' | 'college' | 'admin' | 'facility';

export const NEARBY_CHIPS: {key: NearbyChip; label: string}[] = [
  {key: 'all', label: '전체'},
  {key: 'college', label: '단과대'},
  {key: 'admin', label: '도서관·행정'},
  {key: 'facility', label: '편의시설'},
];

/** 편의시설 칩은 별도 분류 데이터가 없어 이름·구분으로 추정한다(학생회관·체육관·기숙사 등). */
const FACILITY_NAME = /학생회관|체육관|식당|편의|카페|기숙사|생활관/;

export function matchesChip(b: {name: string; college: string | null}, chip: NearbyChip): boolean {
  switch (chip) {
    case 'all':
      return true;
    case 'college':
      return b.college !== null && b.college !== '본부' && b.college !== '기숙사';
    case 'admin':
      return b.college === '본부' && !FACILITY_NAME.test(b.name);
    case 'facility':
      return b.college === '기숙사' || FACILITY_NAME.test(b.name);
  }
}

export interface NearbyCard extends NearbyBuilding {
  imageUrl: string | null;
  legacyBuildNum: number | null;
}

/** 서버 주변 목록(거리 포함)에 건물 목록의 이미지·동 번호를 붙이고 거리순으로 정렬한다. */
export function buildNearbyCards(nearby: NearbyBuilding[], all: BuildingSummary[]): NearbyCard[] {
  const byId = new Map(all.map(b => [b.id, b]));
  return nearby
    .map(n => ({
      ...n,
      imageUrl: byId.get(n.id)?.imageUrl ?? null,
      legacyBuildNum: byId.get(n.id)?.legacyBuildNum ?? null,
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/** 80m / 1.2km */
export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters)}m`;
}

export type BuildingKind = 'library' | 'hall' | 'admin' | 'dorm' | 'college';

/** 건물 종류(아이콘용). 이름·구분으로 추정한다. */
export function buildingKind(name: string, college: string | null): BuildingKind {
  if (/도서관/.test(name)) {
    return 'library';
  }
  if (college === '기숙사' || /기숙사|생활관/.test(name)) {
    return 'dorm';
  }
  if (/학생회관|체육관|식당|편의|카페/.test(name)) {
    return 'hall';
  }
  if (college === '본부') {
    return 'admin';
  }
  return 'college';
}
