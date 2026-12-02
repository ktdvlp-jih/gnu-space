import React from 'react';
import {View} from 'react-native';
import {KindIcon} from './KindIcon';
import {collegeColor} from '../lib/campusSchematic';
import {buildingKind} from '../lib/nearbyList';

interface Props {
  name: string;
  college: string | null;
  size: number;
  selected?: boolean;
}

/**
 * 네이버 지도 마커 아이콘(커스텀 View). 단과대 색 원 + 흰 테두리 + 종류 아이콘 + 옅은 후광.
 * 네이티브가 한 번 비트맵으로 만들어 쓰므로 최상위 View 에 `collapsable={false}` 와 안정적인 key 가 필요하다.
 */
export function CampusMarker({name, college, size, selected = false}: Props) {
  const color = collegeColor(college);
  const core = Math.round(size * 0.78);
  const border = selected ? 3 : 2.5;
  return (
    <View
      key={`${college}/${size}/${selected}`}
      collapsable={false}
      style={{width: size, height: size, alignItems: 'center', justifyContent: 'center'}}>
      <View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color + (selected ? '55' : '33'),
        }}
      />
      <View
        style={{
          width: core,
          height: core,
          borderRadius: core / 2,
          backgroundColor: color,
          borderWidth: border,
          borderColor: '#fff',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <KindIcon kind={buildingKind(name, college)} size={Math.round(core * 0.5)} />
      </View>
    </View>
  );
}
