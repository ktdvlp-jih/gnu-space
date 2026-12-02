import React, {useState} from 'react';
import {Image, View, type StyleProp, type ViewStyle} from 'react-native';
import Svg, {Circle, Rect} from 'react-native-svg';
import {photoUrl} from '../lib/photo';

interface Props {
  url: string | null | undefined;
  size: 'thumb' | 'large';
  style: StyleProp<ViewStyle>;
}

/** 건물 사진. 큰 사진 실패 → 원래 주소, 그것도 없으면 건물 모양 자리표시(사진처럼 보이게 꾸미지 않는다). */
export function BuildingPhoto({url, size, style}: Props) {
  const preferred = photoUrl(url, size);
  const [src, setSrc] = useState(preferred);
  if (!src) {
    return (
      <View style={[{backgroundColor: '#E8EEF5', overflow: 'hidden', alignItems: 'center', justifyContent: 'center'}, style]}>
        <Svg width="60%" height="60%" viewBox="0 0 120 64" aria-hidden>
          <Rect x={24} y={18} width={72} height={36} rx={3} fill="#F7F8FA" />
          <Rect x={34} y={26} width={10} height={8} fill="#C9D6E5" />
          <Rect x={55} y={26} width={10} height={8} fill="#C9D6E5" />
          <Rect x={76} y={26} width={10} height={8} fill="#C9D6E5" />
          <Circle cx={12} cy={50} r={9} fill="#C5DCC5" />
        </Svg>
      </View>
    );
  }
  return (
    <Image
      source={{uri: src}}
      style={[{backgroundColor: '#E8EEF5', overflow: 'hidden'}, style as object]}
      onError={() => setSrc(src === preferred && preferred !== url ? url ?? null : null)}
      accessibilityIgnoresInvertColors
    />
  );
}
