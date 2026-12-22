import React from 'react';
import {TouchableOpacity, View, type StyleProp, type ViewStyle} from 'react-native';
import {colors, radius} from '../theme/tokens';
import {AppText} from './AppText';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'soft' | 'dark';
  height?: number;
  size?: number;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** 바텀시트 안에서는 @gorhom/bottom-sheet 의 TouchableOpacity 를 넘긴다 */
  touchable?: typeof TouchableOpacity;
}

const VARIANT = {
  primary: {bg: colors.primary, fg: '#fff'},
  soft: {bg: colors.primarySoft, fg: colors.primary},
  dark: {bg: colors.ink, fg: '#fff'},
};

/** 캡슐 버튼(주 동작 primary, 보조 soft, 종료 dark) */
export function PillButton({label, onPress, variant = 'primary', height = 44, size = 13, icon, style, disabled, accessibilityLabel, touchable: Touchable = TouchableOpacity}: Props) {
  const v = VARIANT[variant];
  return (
    <Touchable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[{height, borderRadius: radius.pill, backgroundColor: v.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, opacity: disabled ? 0.5 : 1}, style]}>
      <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
        {icon}
        <AppText weight={size >= 16 ? 'extrabold' : 'bold'} size={size} color={v.fg}>
          {label}
        </AppText>
      </View>
    </Touchable>
  );
}
