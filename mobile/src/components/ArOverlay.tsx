import React, {useEffect, useRef} from 'react';
import {ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View} from 'react-native';
import {PinIcon} from './icons';
import {fonts} from '../theme/tokens';
import type {OverlayMarker, PinnedEdge} from '../lib/arOverlay';
import {shouldMove} from '../lib/arLabelMotion';

/** 이보다 흐린 라벨(시야 가장자리·사라지는 중)은 누를 수 없다 — 잘 보이지 않는 라벨이 잘못 눌리지 않게 */
export const PRESS_MIN_OPACITY = 0.3;
/** 라벨은 계속 움직이므로 손가락이 조금 빗나가도 눌리게 터치 영역을 넓힌다(px) */
const PRESS_SLOP = 10;

type Marker = OverlayMarker & {exiting?: boolean};

/** 이 라벨을 지금 누를 수 있는가: 사라지는 중이 아니고 충분히 보일 때 */
export function isPressable(m: Marker): boolean {
  return !m.exiting && m.opacity >= PRESS_MIN_OPACITY;
}

interface Props {
  markers: Marker[];
  pinnedEdge?: PinnedEdge | null;
  loading?: boolean;
  /** 목적지(길안내) — 라벨에 핀 아이콘과 테두리 */
  pinnedId?: number | null;
  /** 'card': AR 가상 시안(거리별 파랑 카드 + 방향 아이콘). 기본은 단과대 색 라벨 */
  variant?: 'label' | 'card';
  /**
   * 지정하면('card' 만) 라벨이 새 위치·크기·투명도로 이 시간(ms) 동안 일정한 속도로 미끄러진다.
   * 라벨 갱신 주기보다 조금 길게 두면 주기 사이가 끊김 없이 이어진다(AR 현장). 없으면 즉시 옮긴다(AR 가상 드래그).
   */
  animateMs?: number;
  /** 라벨을 누르면 호출(건물 상세 열기). 없으면 라벨은 터치를 받지 않고 아래 화면으로 넘긴다. */
  onPress?: (buildingId: number) => void;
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
export function ArOverlay({markers, pinnedEdge, loading, variant = 'label', pinnedId = null, animateMs, onPress}: Props) {
  if (loading) {
    return <ActivityIndicator style={styles.loader} color="#fff" />;
  }
  return (
    // 라벨 사이 빈 곳의 터치는 아래(카메라·드래그 회전)로 넘긴다
    <View style={StyleSheet.absoluteFill} pointerEvents={onPress ? 'box-none' : 'none'}>
      {markers.map(b =>
        variant === 'card' ? (
          animateMs ? (
            <AnimatedCardLabel key={b.id} b={b} pinned={b.id === pinnedId} duration={animateMs} onPress={onPress} />
          ) : (
            <CardLabel key={b.id} b={b} pinned={b.id === pinnedId} onPress={onPress} />
          )
        ) : (
          <View
            key={b.id}
            pointerEvents="none"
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
        <View pointerEvents="none" style={[styles.edge, pinnedEdge.side === 'left' ? styles.edgeLeft : styles.edgeRight]}>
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
  animated: {position: 'absolute', left: 0, top: 0, alignItems: 'center'},
  pressed: {opacity: 0.7},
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

/** 캡슐 라벨 + 아래로 내려오는 흰 선(건물 위치를 가리킨다) — 즉시/애니메이션 라벨 공용 내용 */
function CardBody({b, pinned, onPress}: {b: Marker; pinned: boolean; onPress?: (id: number) => void}) {
  const pill = (
    <View style={[styles.pill, {backgroundColor: distanceBackground(b.t)}, pinned && styles.pinned]}>
      {pinned ? <PinIcon size={14} color="#fff" /> : null}
      <Text style={styles.pillName} numberOfLines={1}>
        {b.name}
      </Text>
      <Text style={styles.pillDist}>{Math.round(b.distanceMeters)}m</Text>
    </View>
  );
  return (
    <>
      {onPress && isPressable(b) ? (
        <Pressable
          onPress={() => onPress(b.id)}
          hitSlop={PRESS_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`${b.name}, ${Math.round(b.distanceMeters)}미터`}
          accessibilityHint="건물 상세 정보를 엽니다"
          style={({pressed}) => pressed && styles.pressed}>
          {pill}
        </Pressable>
      ) : (
        pill
      )}
      <View style={styles.stem} />
    </>
  );
}

/**
 * 주기적으로 위치가 바뀌는 라벨(AR 현장). 새 목표가 오면 지금 위치에서 목표까지 duration 동안 일정한 속도로 움직인다 —
 * duration 이 주기보다 조금 길어 다음 목표가 늘 움직이는 도중에 와서, 폰을 계속 돌리면 끊김 없이 이어지고 멈추면 곧 제자리에 선다.
 * 움직임은 transform·opacity 만 바꿔 네이티브 드라이버(UI 스레드)로 돌린다 — JS 가 바빠도 버벅이지 않는다.
 * 처음 나타날 때는 제자리에서 흐릿하게 나타나고, 목표 변화가 LABEL_DEADBAND_PX 미만이면 위치는 그대로 둔다.
 */
function AnimatedCardLabel({b, pinned, duration, onPress}: {b: Marker; pinned: boolean; duration: number; onPress?: (id: number) => void}) {
  const left = b.x - b.width / 2;
  const anim = useRef<{x: Animated.Value; y: Animated.Value; o: Animated.Value; s: Animated.Value; at: {x: number; y: number}} | null>(null);
  if (anim.current === null) {
    anim.current = {
      x: new Animated.Value(left),
      y: new Animated.Value(b.y),
      o: new Animated.Value(0),
      s: new Animated.Value(b.scale),
      at: {x: left, y: b.y},
    };
  }
  const a = anim.current;
  useEffect(() => {
    const cfg = {duration, easing: Easing.linear, useNativeDriver: true};
    // 사라질 때(투명도 0 목표)는 더 빨리 흐려진다 — 다음 주기에 목록에서 빠지기 전에 완전히 투명해야 툭 끊기지 않는다
    const fade = b.opacity === 0 ? Math.round(duration * 0.75) : duration;
    const list = [Animated.timing(a.o, {...cfg, duration: fade, toValue: b.opacity}), Animated.timing(a.s, {...cfg, toValue: b.scale})];
    const to = {x: left, y: b.y};
    if (shouldMove(a.at, to)) {
      a.at = to;
      list.push(Animated.timing(a.x, {...cfg, toValue: to.x}), Animated.timing(a.y, {...cfg, toValue: to.y}));
    }
    // 같은 값에 새 애니메이션을 시작하면 이전 것은 그 자리에서 멈추고 이어진다(되돌아가지 않는다)
    Animated.parallel(list).start();
  }, [a, left, b.y, b.opacity, b.scale, duration]);
  useEffect(() => () => [a.x, a.y, a.o, a.s].forEach(v => v.stopAnimation()), [a]);
  return (
    <Animated.View
      pointerEvents={onPress && isPressable(b) ? 'box-none' : 'none'}
      style={[
        styles.animated,
        {
          width: b.width,
          height: b.height,
          zIndex: b.zIndex,
          opacity: a.o,
          transform: [{translateX: a.x}, {translateY: a.y}, {scale: a.s}],
        },
      ]}>
      <CardBody b={b} pinned={pinned} onPress={onPress} />
    </Animated.View>
  );
}

/** AR 카드 라벨(거리뷰가 꺼졌을 때·AR 현장). 거리뷰가 켜져 있으면 같은 모양을 거리뷰 페이지가 그린다. */
function CardLabel({b, pinned, onPress}: {b: Marker; pinned: boolean; onPress?: (id: number) => void}) {
  return (
    <View
      pointerEvents={onPress && isPressable(b) ? 'box-none' : 'none'}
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
      <CardBody b={b} pinned={pinned} onPress={onPress} />
    </View>
  );
}
