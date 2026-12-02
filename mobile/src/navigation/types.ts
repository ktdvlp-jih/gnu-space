import type {NavigatorScreenParams} from '@react-navigation/native';

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  BuildingDetail: {buildingId: number};
  FloorMap: {buildingId: number};
  Panorama: {buildingId: number};
  /** roomNumber 가 있으면 해당 호실이 있는 층을 열고 그 방을 강조한다 */
  FloorPlan: {buildingId: number; roomNumber?: number};
};

export type MainTabParamList = {
  Explore: undefined;
  Search: undefined;
  AI: undefined;
};
