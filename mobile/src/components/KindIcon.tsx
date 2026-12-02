import React from 'react';
import {BookIcon, BuildingIcon, PeopleIcon} from './icons';
import type {BuildingKind} from '../lib/nearbyList';

/** 건물 종류별 아이콘(도서관 / 학생회관·기숙사 / 그 외) */
export function KindIcon({kind, size = 14, color = '#fff'}: {kind: BuildingKind; size?: number; color?: string}) {
  if (kind === 'library') {
    return <BookIcon size={size} color={color} />;
  }
  if (kind === 'hall' || kind === 'dorm') {
    return <PeopleIcon size={size} color={color} />;
  }
  return <BuildingIcon size={size} color={color} />;
}
