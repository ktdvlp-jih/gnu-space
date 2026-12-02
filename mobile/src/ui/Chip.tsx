import React from 'react';
import {TouchableOpacity, type StyleProp, type ViewStyle} from 'react-native';
import {colors, radius} from '../theme/tokens';
import {AppText} from './AppText';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** 필터·층 선택 칩. 선택되면 검정 배경. 터치 높이 44px. */
export function Chip({label, selected = false, onPress, style}: Props) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{selected}}
      style={[
        {
          height: 44,
          paddingHorizontal: 14,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: selected ? colors.ink : colors.line,
          backgroundColor: selected ? colors.ink : colors.surface,
          justifyContent: 'center',
        },
        style,
      ]}>
      <AppText weight={selected ? 'bold' : 'semibold'} size={14} color={selected ? '#fff' : colors.text}>
        {label}
      </AppText>
    </TouchableOpacity>
  );
}
