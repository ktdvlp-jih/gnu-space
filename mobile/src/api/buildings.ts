import {apiClient} from './client';
import type {
  BuildingDetail,
  BuildingSummary,
  FloorMap,
  BuildingFloorInfo,
  ContainingBuilding,
  FloorPlan,
  NearbyBuilding,
} from '../types/building';

export async function fetchBuildings(): Promise<BuildingSummary[]> {
  const {data} = await apiClient.get<BuildingSummary[]>('/api/v1/buildings');
  return data;
}

export async function searchBuildings(q: string): Promise<BuildingSummary[]> {
  const {data} = await apiClient.get<BuildingSummary[]>('/api/v1/buildings/search', {
    params: {q},
  });
  return data;
}

export async function fetchBuilding(id: number): Promise<BuildingDetail> {
  const {data} = await apiClient.get<BuildingDetail>(`/api/v1/buildings/${id}`);
  return data;
}

export async function fetchNearbyBuildings(
  lat: number,
  lon: number,
  radius = 200,
): Promise<NearbyBuilding[]> {
  const {data} = await apiClient.get<NearbyBuilding[]>('/api/v1/buildings/nearby', {
    params: {lat, lon, radius},
  });
  return data;
}

export async function fetchContainingBuildings(
  lat: number,
  lon: number,
): Promise<ContainingBuilding[]> {
  const {data} = await apiClient.get<ContainingBuilding[]>(
    '/api/v1/buildings/containing',
    {params: {lat, lon}},
  );
  return data;
}

export async function fetchFloorInfo(buildingId: number): Promise<BuildingFloorInfo> {
  const {data} = await apiClient.get<BuildingFloorInfo>(
    `/api/v1/buildings/${buildingId}/floor-info`,
  );
  return data;
}

export async function fetchFloorPlans(buildingId: number): Promise<FloorPlan[]> {
  const {data} = await apiClient.get<FloorPlan[]>(
    `/api/v1/buildings/${buildingId}/floor-plans`,
  );
  return data;
}

export async function fetchFloorMaps(buildingId: number): Promise<FloorMap[]> {
  const {data} = await apiClient.get<FloorMap[]>(
    `/api/v1/buildings/${buildingId}/floors`,
  );
  return data;
}

export async function login(username: string, password: string): Promise<string> {
  const {data} = await apiClient.post<{accessToken: string}>('/api/v1/auth/login', {
    username,
    password,
  });
  return data.accessToken;
}
