import {create} from 'zustand';

export type ExploreMode = 'map' | 'ar' | 'ar-virtual';

interface AppState {
  /** 네이버 거리뷰 이용 안내(정보 제공)에 동의했는가. 이번 실행 동안 유지된다. */
  panoramaConsent: boolean;
  setPanoramaConsent: (agreed: boolean) => void;
  /** 탐색 화면의 모드: 위치 기반(지도) / AR(현장) / AR(가상 현장). 한 번에 하나만 마운트된다. */
  exploreMode: ExploreMode;
  setExploreMode: (mode: ExploreMode) => void;
  authToken: string | null;
  setAuthToken: (token: string | null) => void;
  userLocation: {latitude: number; longitude: number} | null;
  setUserLocation: (loc: {latitude: number; longitude: number} | null) => void;
}

export const useAppStore = create<AppState>(set => ({
  panoramaConsent: false,
  setPanoramaConsent: agreed => set({panoramaConsent: agreed}),
  exploreMode: 'map',
  setExploreMode: mode => set({exploreMode: mode}),
  authToken: null,
  setAuthToken: token => set({authToken: token}),
  userLocation: null,
  setUserLocation: loc => set({userLocation: loc}),
}));
