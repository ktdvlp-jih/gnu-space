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
import type {MainTabParamList, RootStackParamList} from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  return (
    <Tab.Navigator screenOptions={{headerShown: true}}>
      <Tab.Screen name="Explore" component={ExploreScreen} options={{title: '탐색'}} />
      <Tab.Screen name="Search" component={SearchScreen} options={{title: '건물 검색'}} />
      <Tab.Screen name="AI" component={AISearchScreen} options={{title: 'AI 검색'}} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="BuildingDetail"
        component={BuildingDetailScreen}
        options={{title: '건물 상세'}}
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
