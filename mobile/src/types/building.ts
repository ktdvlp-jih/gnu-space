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

export interface FloorMap {
  id: number;
  floor: number;
  mapPath: string | null;
}
