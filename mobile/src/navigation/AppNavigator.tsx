import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {ExploreScreen} from '../screens/ExploreScreen';
import {SearchScreen} from '../screens/SearchScreen';
import {AISearchScreen} from '../screens/AISearchScreen';
import {BuildingDetailScreen} from '../screens/BuildingDetailScreen';
import {FloorMapScreen} from '../screens/FloorMapScreen';
import {FloorPlanScreen} from '../screens/FloorPlanScreen';
import {PanoramaScreen} from '../screens/PanoramaScreen';
import {FloatingTabBar} from '../ui/FloatingTabBar';
import {fonts} from '../theme/tokens';
import type {MainTabParamList, RootStackParamList} from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  return (
    <Tab.Navigator
      // 시안: 각 화면이 자체 제목을 그리고, 탭바는 화면 위에 떠 있다
      screenOptions={{headerShown: false}}
      tabBar={props => <FloatingTabBar {...props} />}>
      <Tab.Screen name="Explore" component={ExploreScreen} options={{title: '탐색'}} />
      <Tab.Screen name="Search" component={SearchScreen} options={{title: '건물 검색'}} />
      <Tab.Screen name="AI" component={AISearchScreen} options={{title: 'AI 검색'}} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{headerTitleStyle: {fontFamily: fonts.bold}, headerBackTitleStyle: {fontFamily: fonts.medium}}}>
      <Stack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="BuildingDetail"
        component={BuildingDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="FloorMap"
        component={FloorMapScreen}
        options={{title: '내부 지도'}}
      />
      <Stack.Screen
        name="FloorPlan"
        component={FloorPlanScreen}
        options={{title: '층별 도식'}}
      />
      <Stack.Screen
        name="Panorama"
        component={PanoramaScreen}
        options={{title: '거리뷰'}}
      />
    </Stack.Navigator>
  );
}
