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

export interface FloorMap {
  id: number;
  floor: number;
  mapPath: string | null;
}
