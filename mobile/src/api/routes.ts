import axios from 'axios';
import {apiClient} from './client';
import type {WalkingRoute} from '../types/route';

export async function fetchRoute(
  fromLat: number,
  fromLon: number,
  toBuildingId: number,
): Promise<WalkingRoute> {
  const {data} = await apiClient.get<WalkingRoute>('/api/v1/routes', {
    params: {fromLat, fromLon, toBuildingId},
  });
  return data;
}

/** 화면에 보여 줄 오류 문구. 422(경로 안내 불가)는 서버의 설명을 그대로 쓴다. */
export function routeErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{message?: unknown}>(error)) {
    const message = error.response?.data?.message;
    if (error.response?.status === 422 && typeof message === 'string') {
      return message;
    }
  }
  return '경로를 불러오지 못했습니다. 서버 상태를 확인하세요.';
}
