import type {BuildingFloorInfo} from '../types/building';

/** 화면에 보여 줄 층 안내가 있는가(개요 문구만 있어도 보여 준다) */
export function hasFloorInfo(info: BuildingFloorInfo | undefined): info is BuildingFloorInfo {
  return !!info && (info.floors.length > 0 || !!info.note);
}

/** 출처 문구: "출처: 경상국립대학교 캠퍼스맵 (2026-11-30 수집)" */
export function attribution(info: BuildingFloorInfo): string {
  const src = info.source === 'gnu-campusmap' ? '경상국립대학교 캠퍼스맵' : info.source ?? '출처 미상';
  return info.collectedAt ? `출처: ${src} (${info.collectedAt} 수집)` : `출처: ${src}`;
}
