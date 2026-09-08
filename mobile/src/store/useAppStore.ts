import {create} from 'zustand';

interface AppState {
  authToken: string | null;
  setAuthToken: (token: string | null) => void;
  userLocation: {latitude: number; longitude: number} | null;
  setUserLocation: (loc: {latitude: number; longitude: number} | null) => void;
}

export const useAppStore = create<AppState>(set => ({
  authToken: null,
  setAuthToken: token => set({authToken: token}),
  userLocation: null,
  setUserLocation: loc => set({userLocation: loc}),
}));
