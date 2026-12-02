import React from 'react';
import {Text, type TextProps} from 'react-native';
import {colors, fonts, type FontWeight} from '../theme/tokens';

interface Props extends TextProps {
  weight?: FontWeight;
  size?: number;
  color?: string;
  /** 줄 높이(px). 없으면 글자 크기의 1.4배 */
  lh?: number;
}

/** Pretendard 를 쓰는 기본 글자. 굵기는 weight 로 고른다(fontWeight 를 쓰지 않는다). */
export function AppText({weight = 'medium', size = 15, color = colors.text, lh, style, ...rest}: Props) {
  return (
    <Text
      {...rest}
      style={[{fontFamily: fonts[weight], fontSize: size, color, lineHeight: lh ?? Math.round(size * 1.4)}, style]}
    />
  );
}
