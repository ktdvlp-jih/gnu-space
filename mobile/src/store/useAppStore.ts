import {create} from 'zustand';

export type ExploreMode = 'map' | 'ar' | 'ar-virtual';

interface AppState {
  /** 네이버 거리뷰 이용 안내(정보 제공)에 동의했는가. 이번 실행 동안 유지된다. */
  panoramaConsent: boolean;
  setPanoramaConsent: (agreed: boolean) => void;
  /** 탐색 화면의 모드: 위치 기반(지도) / AR(현장) / AR(가상 현장). 한 번에 하나만 마운트된다. */
  exploreMode: ExploreMode;
  setExploreMode: (mode: ExploreMode) => void;
  /** 길찾기 목적지 건물 id. null 이면 길찾기 중이 아니다. 경로 자체는 서버 상태(TanStack Query). */
  routeTargetId: number | null;
  /** 다른 화면(건물 상세 'AR로 보기')이 AR 가상에 보낸 위치 요청. nonce 가 바뀔 때마다 그 위치로 옮긴다. */
  virtualSiteRequest: {name: string; latitude: number; longitude: number; nonce: number} | null;
  requestVirtualSite: (site: {name: string; latitude: number; longitude: number}) => void;
  setRouteTargetId: (id: number | null) => void;
  authToken: string | null;
  setAuthToken: (token: string | null) => void;
  userLocation: {latitude: number; longitude: number} | null;
  setUserLocation: (loc: {latitude: number; longitude: number} | null) => void;
  /** AR 현장·AR 가상의 화면 도구(거리 칩·미니맵·상태 표시 등)를 숨겼는가. 두 화면이 같은 값을 쓴다. 이번 실행 동안 유지. */
  arControlsHidden: boolean;
  setArControlsHidden: (hidden: boolean) => void;
}

export const useAppStore = create<AppState>(set => ({
  panoramaConsent: false,
  setPanoramaConsent: agreed => set({panoramaConsent: agreed}),
  exploreMode: 'map',
  setExploreMode: mode => set({exploreMode: mode}),
  routeTargetId: null,
  setRouteTargetId: id => set({routeTargetId: id}),
  virtualSiteRequest: null,
  requestVirtualSite: site => set({virtualSiteRequest: {...site, nonce: Date.now()}}),
  authToken: null,
  setAuthToken: token => set({authToken: token}),
  userLocation: null,
  setUserLocation: loc => set({userLocation: loc}),
  arControlsHidden: false,
  setArControlsHidden: hidden => set({arControlsHidden: hidden}),
}));
