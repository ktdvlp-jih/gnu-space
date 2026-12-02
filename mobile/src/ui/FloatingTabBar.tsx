import React from 'react';
import {TouchableOpacity, View} from 'react-native';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {CompassIcon, SearchIcon, SparkleIcon} from '../components/icons';
import {useAppStore} from '../store/useAppStore';
import {colors, radius, TAB_BAR_HEIGHT} from '../theme/tokens';
import {AppText} from './AppText';
import {Glass} from './Glass';
import {useFloatingInsets} from './useFloatingInsets';

const ICONS: Record<string, typeof CompassIcon> = {Explore: CompassIcon, Search: SearchIcon, AI: SparkleIcon};

/**
 * 화면 위에 떠 있는 캡슐형 탭바(시안). 선택된 탭은 파란 캡슐 + 아이콘 + 글자.
 * 길찾기·AR 길안내 중(탐색 탭)에는 안내 화면을 가리지 않도록 숨긴다.
 */
export function FloatingTabBar({state, descriptors, navigation}: BottomTabBarProps) {
  const {tabBottom} = useFloatingInsets();
  const routing = useAppStore(s => s.routeTargetId !== null);
  const current = state.routes[state.index]?.name;
  if (routing && current === 'Explore') {
    return null;
  }
  return (
    <Glass
      radius={radius.pill}
      style={{position: 'absolute', left: 24, right: 24, bottom: tabBottom, height: TAB_BAR_HEIGHT, padding: 7, flexDirection: 'row', gap: 4}}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const {options} = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const Icon = ICONS[route.name] ?? CompassIcon;
        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{selected: focused}}
            accessibilityLabel={label}
            onPress={() => {
              const event = navigation.emit({type: 'tabPress', target: route.key, canPreventDefault: true});
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }}
            style={{flex: focused ? 1.15 : 1, borderRadius: radius.pill, backgroundColor: focused ? colors.primary : 'transparent'}}>
            <View style={{flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6}}>
              <Icon size={20} color={focused ? '#fff' : colors.text} />
              <AppText weight={focused ? 'bold' : 'semibold'} size={14} color={focused ? '#fff' : colors.text}>
                {label}
              </AppText>
            </View>
          </TouchableOpacity>
        );
      })}
    </Glass>
  );
}
