import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import {PinIcon} from './icons';
import {fonts} from '../theme/tokens';
import type {OverlayMarker, PinnedEdge} from '../lib/arOverlay';

interface Props {
  markers: OverlayMarker[];
  pinnedEdge?: PinnedEdge | null;
  loading?: boolean;
  /** 목적지(길안내) — 라벨에 핀 아이콘과 테두리 */
  pinnedId?: number | null;
  /** 'card': AR 가상 시안(거리별 파랑 카드 + 방향 아이콘). 기본은 단과대 색 라벨 */
  variant?: 'label' | 'card';
}

/** 거리 비율 t(0~1) → 곡선. 가까운 건물끼리의 차이가 더 잘 보이게 한다(t^0.7). */
export function distanceCurve(t: number): number {
  return Math.pow(Math.min(1, Math.max(0, t)), 0.7);
}

const NEAR = {r: 29, g: 78, b: 216, a: 0.95}; // #1d4ed8
const FAR = {r: 58, g: 120, b: 201, a: 0.85}; // #3a78c9 — 이보다 밝으면 흰 글자가 읽기 어렵다

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * 거리에 따라 배경만 연속으로 연해진다(단계 없음). 글자는 항상 흰색 그대로다.
 * 가까움 #1d4ed8(흰 글자 대비 6.7:1) → 멂 #3a78c9(4.5:1), 배경 알파 0.95 → 0.85.
 */
export function distanceBackground(t: number): string {
  const k = distanceCurve(t);
  const r = Math.round(lerp(NEAR.r, FAR.r, k));
  const g = Math.round(lerp(NEAR.g, FAR.g, k));
  const b = Math.round(lerp(NEAR.b, FAR.b, k));
  const a = lerp(NEAR.a, FAR.a, k).toFixed(3);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * 방위각 기반 건물 라벨 레이어(카메라 AR·가상 현장 공용).
 * 위치·크기·투명도·z순서는 computeOverlays 가 정한다 — 여기서는 화면 안쪽으로 되돌리지(clamp) 않는다.
 */
export function ArOverlay({markers, pinnedEdge, loading, variant = 'label', pinnedId = null}: Props) {
  if (loading) {
    return <ActivityIndicator style={styles.loader} color="#fff" />;
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {markers.map(b =>
        variant === 'card' ? (
          <CardLabel key={b.id} b={b} pinned={b.id === pinnedId} />
        ) : (
          <View
            key={b.id}
            style={[
              styles.marker,
              {
                left: b.x - b.width / 2,
                top: b.y,
                width: b.width,
                height: b.height,
                opacity: b.opacity,
                zIndex: b.zIndex,
                transform: [{scale: b.scale}],
                backgroundColor: b.color + 'B3',
              },
            ]}>
            <Text style={styles.markerText} numberOfLines={1}>{b.name}</Text>
            <Text style={styles.distance}>{Math.round(b.distanceMeters)}m</Text>
          </View>
        ),
      )}
      {pinnedEdge ? (
        <View style={[styles.edge, pinnedEdge.side === 'left' ? styles.edgeLeft : styles.edgeRight]}>
          <Text style={styles.edgeText}>
            {pinnedEdge.side === 'left' ? '◀ ' : ''}{pinnedEdge.name} {Math.round(pinnedEdge.distanceMeters)}m{pinnedEdge.side === 'right' ? ' ▶' : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loader: {position: 'absolute', top: '50%', alignSelf: 'center'},
  marker: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    justifyContent: 'center',
  },
  pill: {
    height: 36,
    maxWidth: '100%',
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#0B285A',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: {width: 0, height: 4},
  },
  pinned: {borderWidth: 2, borderColor: '#fff'},
  pillName: {color: '#fff', fontFamily: fonts.extrabold, fontSize: 15, flexShrink: 1},
  pillDist: {color: '#fff', fontFamily: fonts.bold, fontSize: 13},
  stem: {width: 2, height: 8, backgroundColor: '#fff', opacity: 0.9},
  markerText: {color: '#fff', fontWeight: '700', fontSize: 13, flexShrink: 1},
  distance: {color: '#fff', fontSize: 11, marginTop: 2},
  edge: {
    position: 'absolute',
    top: '45%',
    backgroundColor: 'rgba(11,87,181,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  edgeLeft: {left: 8},
  edgeRight: {right: 8},
  edgeText: {color: '#fff', fontSize: 12, fontWeight: '700'},
});

/** AR 카드 라벨(거리뷰가 꺼졌을 때·AR 현장). 거리뷰가 켜져 있으면 같은 모양을 거리뷰 페이지가 그린다. */
function CardLabel({b, pinned}: {b: OverlayMarker; pinned: boolean}) {
  return (
    <View
      style={{
        position: 'absolute',
        left: b.x - b.width / 2,
        top: b.y,
        width: b.width,
        height: b.height,
        alignItems: 'center',
        opacity: b.opacity,
        zIndex: b.zIndex,
        transform: [{scale: b.scale}],
      }}>
      {/* 시안: 캡슐 라벨 + 아래로 내려오는 흰 선(건물 위치를 가리킨다) */}
      <View style={[styles.pill, {backgroundColor: distanceBackground(b.t)}, pinned && styles.pinned]}>
        {pinned ? <PinIcon size={14} color="#fff" /> : null}
        <Text style={styles.pillName} numberOfLines={1}>
          {b.name}
        </Text>
        <Text style={styles.pillDist}>{Math.round(b.distanceMeters)}m</Text>
      </View>
      <View style={styles.stem} />
    </View>
  );
}
