export interface BuildingSummary {
  id: number;
  legacyBuildNum: number;
  name: string;
  latitude: number;
  longitude: number;
  college: string | null;
  wifi: boolean;
  imageUrl: string | null;
}

export interface Department {
  id: number;
  deptName: string;
  roomNumber: number | null;
  description: string | null;
  webPage: string | null;
}

export interface BuildingDetail extends BuildingSummary {
  description: string | null;
  departments: Department[];
}

export interface NearbyBuilding {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  college: string | null;
  distanceMeters: number;
}

/** GET /api/v1/buildings/containing — 좌표를 외곽에 포함하는 건물 */
export interface ContainingBuilding extends NearbyBuilding {
  /** 'approx-buffer-20m' 이면 점 주변 20m 근사 외곽(실제 도면 아님) */
  footprintSource: string | null;
}

/** GET /api/v1/buildings/{id}/floor-info — 층마다 어떤 시설이 있는지(출처: 학교 캠퍼스맵) */
export interface FloorInfoRow {
  label: string;
  floorMin: number | null;
  floorMax: number | null;
  items: string[];
}

export interface BuildingFloorInfo {
  note: string | null;
  floors: FloorInfoRow[];
  source: string | null;
  collectedAt: string | null;
}

export type PlanRoomType =
  | 'classroom'
  | 'lab'
  | 'office'
  | 'study'
  | 'service'
  | 'stairs';

export type PlanConfidence = 'high' | 'medium' | 'low';

/** 층별 도식의 방(스키마 v1). x/y/w/h 는 도식용 값이며 실제 배치가 아닐 수 있다. */
export interface PlanRoom {
  id: string;
  label: string;
  type: PlanRoomType;
  x: number;
  y: number;
  w: number;
  h: number;
  detail: string;
  /** 근거 자료(db / legacy-app-2018 / namu-wiki / 학교 안내 …) */
  source: string;
  confidence: PlanConfidence;
}

export interface PlanLayout {
  version: number;
  kind: 'schematic' | string;
  size: {w: number; h: number};
  corridor?: {x: number; y: number; w: number; h: number};
  note?: string;
  rooms: PlanRoom[];
}

/** GET /api/v1/buildings/{id}/floor-plans */
export interface FloorPlan {
  floor: number;
  source: string;
  layout: PlanLayout;
}

export interface FloorMap {
  id: number;
  floor: number;
  mapPath: string | null;
}
