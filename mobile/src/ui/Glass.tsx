import React from 'react';
import {Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle} from 'react-native';
import {BlurView} from '@react-native-community/blur';
import {shadow} from '../theme/tokens';

interface Props extends ViewProps {
  style?: StyleProp<ViewStyle>;
  /** 모서리 반지름(블러 레이어도 같은 모양으로 자른다) */
  radius: number;
  children?: React.ReactNode;
}

/**
 * 반투명 유리 패널(시안의 liquid glass). iOS 는 실제 블러 + 흰 70% 막, Android 는 지도(네이티브 표면) 위
 * 블러가 불안정해 흰 92% 불투명 배경으로 대신한다. 글자 대비가 우선이다.
 */
export function Glass({style, radius, children, ...rest}: Props) {
  return (
    <View {...rest} style={[shadow.float, {borderRadius: radius}, style]}>
      <View style={[StyleSheet.absoluteFill, {borderRadius: radius, overflow: 'hidden'}]} pointerEvents="none">
        {Platform.OS === 'ios' ? (
          <BlurView style={StyleSheet.absoluteFill} blurType="light" blurAmount={24} reducedTransparencyFallbackColor="#ffffff" />
        ) : null}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.70)' : 'rgba(255,255,255,0.94)',
              borderRadius: radius,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.75)',
            },
          ]}
        />
      </View>
      {children}
    </View>
  );
}
