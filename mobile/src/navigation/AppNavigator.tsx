import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {MapScreen} from '../screens/MapScreen';
import {SearchScreen} from '../screens/SearchScreen';
import {AISearchScreen} from '../screens/AISearchScreen';
import {ARScreen} from '../screens/ARScreen';
import {BuildingDetailScreen} from '../screens/BuildingDetailScreen';
import {FloorMapScreen} from '../screens/FloorMapScreen';
import type {MainTabParamList, RootStackParamList} from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  return (
    <Tab.Navigator screenOptions={{headerShown: true}}>
      <Tab.Screen name="Map" component={MapScreen} options={{title: '캠퍼스 지도'}} />
      <Tab.Screen name="Search" component={SearchScreen} options={{title: '건물 검색'}} />
      <Tab.Screen name="AI" component={AISearchScreen} options={{title: 'AI 검색'}} />
      <Tab.Screen name="AR" component={ARScreen} options={{title: 'AR'}} />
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
    </Stack.Navigator>
  );
}
