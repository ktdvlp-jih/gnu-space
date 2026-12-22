import React, {forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState} from 'react';
import {Platform, StyleSheet, View, type LayoutChangeEvent} from 'react-native';
import BottomSheet, {useBottomSheetSpringConfigs} from '@gorhom/bottom-sheet';
import Animated, {Extrapolation, interpolate, useAnimatedStyle, useSharedValue} from 'react-native-reanimated';
import {colors, radius} from '../theme/tokens';
import {useSheetGestures} from './useSheetGestures';

/**
 * 펼침 위치 위로 남겨 두는 공간(px). 끝을 넘겨 당길 때(고무줄) 손잡이·둥근 모서리가 잘리지 않게 한다.
 * 라이브러리의 저항식(√거리×2.5)이 화면 높이에서도 이 값을 넘지 않는다.
 */
const OVERDRAG_ROOM = 72;
/**
 * 놓는 순간의 속도를 이어받는 스프링. 감쇠비 1(임계 감쇠) — 튕김 없이 붙는다.
 * 끝무렵 1px 아래의 느린 꼬리를 남기지 않도록 정지 기준을 둔다.
 */
const SPRING = {damping: 38, stiffness: 361, mass: 1, energyThreshold: 1e-6};
/** 세로로 이만큼 움직여야 시트가 끌리고, 가로로 먼저 움직이면 양보한다(가로 목록 스크롤·버튼 탭) */
const ACTIVE_OFFSET_Y: [number, number] = [-8, 8];
const FAIL_OFFSET_X: [number, number] = [-14, 14];

type Stage = 'full' | number;

export interface CampusSheetHandle {
  /** 가장 높은 단계로 */
  expand: () => void;
  collapse: () => void;
  /** 다음 단계로, 가장 높은 단계에서는 접힘으로(접힘 → … → 가장 높은 단계 → 접힘) */
  toggle: () => void;
  /** 아래로 밀어 닫을 때와 같은 애니메이션으로 닫는다(닫힘을 쓰는 시트만) */
  close: () => void;
}

interface Props {
  /** 시트가 펼쳐질 수 있는 영역의 위·아래(화면 px) */
  top: number;
  bottom: number;
  /** 머리 부분(손잡이·제목 등). 접힘 높이 = 이 부분의 높이. 어디서 끌어도 시트가 움직인다. */
  header: React.ReactNode;
  /**
   * 펼침 단계의 높이: 'full' 은 영역 끝(top)까지, 숫자는 머리 부분 아래에 더 보일 높이(px).
   * 배열이면 낮은 단계부터 여러 단계(예: 중간 → 전체). 단계는 접힘(0) 다음부터 1, 2, … 로 센다.
   */
  expanded: Stage | readonly Stage[];
  /** 처음 단계(0 접힘, 1 첫 펼침 단계, …) */
  initialIndex?: number;
  /** 아래로 밀어(또는 close()) 닫을 수 있는지. 닫히는 동안 위치에 따라 흐려지고, 다 사라진 뒤 onClosed. */
  closable?: boolean;
  onClosed?: () => void;
  /** 단계가 바뀌기 시작할 때(-1 닫힘, 0 접힘, 1 이상 펼침 단계)와 그 단계의 시트 높이('full' 이면 Infinity) */
  onIndexChange?: (index: number, height: number) => void;
  children: React.ReactNode;
}

/**
 * 앱의 모든 바닥 시트(건물 정보·주변 건물·AR 가상)가 쓰는 공통 시트. 다른 것은 내용과 펼침 높이뿐이다.
 * - 끌기·판정·스프링은 UI 스레드에서 처리한다(@gorhom/bottom-sheet + useSheetGestures) — 끄는 동안 React 를 다시 그리지 않는다.
 * - 손가락을 1:1 로 따라오고, 놓는 순간의 위치와 마지막 움직임 방향으로 단계를 정한다(lib/sheetRelease).
 * - 배경은 불투명하다(지도·거리뷰 위의 실시간 블러·반투명 겹침은 끄는 동안 프레임을 떨어뜨린다).
 * - 닫힘은 시트 전체(바깥 상자 하나)의 투명도로 흐려진다 — 안쪽 요소가 따로 비치지 않는다.
 */
export const CampusSheet = forwardRef<CampusSheetHandle, Props>(function CampusSheet(
  {top, bottom, header, expanded, initialIndex = 0, closable = false, onClosed, onIndexChange, children},
  ref,
) {
  const sheet = useRef<BottomSheet>(null);
  const index = useRef<number>(initialIndex);
  const [headerHeight, setHeaderHeight] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const position = useSharedValue(0);
  const containerHeight = useSharedValue(0);
  const spring = useBottomSheetSpringConfigs(SPRING);

  // 배열 prop 을 매 렌더 새로 넘겨도 단계가 같으면 다시 계산하지 않는다
  const stagesKey = (Array.isArray(expanded) ? expanded : [expanded]).join(',');
  const snapPoints = useMemo(() => {
    if (headerHeight === null) {
      return null;
    }
    const stages = stagesKey.split(',').map(st => (st === 'full' ? ('100%' as const) : headerHeight + Number(st)));
    return [headerHeight, ...stages];
  }, [headerHeight, stagesKey]);
  const lastIndex = Array.isArray(expanded) ? expanded.length : 1;

  useImperativeHandle(
    ref,
    () => ({
      expand: () => sheet.current?.snapToIndex(lastIndex),
      collapse: () => sheet.current?.snapToIndex(0),
      toggle: () => sheet.current?.snapToIndex(index.current >= lastIndex || index.current < 0 ? 0 : index.current + 1),
      close: () => (closable ? sheet.current?.close() : sheet.current?.snapToIndex(0)),
    }),
    [closable, lastIndex],
  );

  const onHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    setHeaderHeight(prev => (prev === null || Math.abs(prev - h) > 1 ? h : prev));
  }, []);
  const onAreaLayout = useCallback(
    (e: LayoutChangeEvent) => {
      containerHeight.value = e.nativeEvent.layout.height;
    },
    [containerHeight],
  );

  const onAnimate = useCallback(
    (_from: number, to: number) => {
      index.current = to;
      setClosing(to === -1);
      if (onIndexChange && snapPoints) {
        const target = to < 0 ? 0 : snapPoints[to];
        onIndexChange(to, typeof target === 'number' ? target : Number.POSITIVE_INFINITY);
      }
    },
    [onIndexChange, snapPoints],
  );

  // 접힘 위치 → 닫힘 위치(영역 바닥) 사이에서 위치에 따라 흐려진다. 되돌리면 다시 선명해진다.
  const fadeStyle = useAnimatedStyle(() => {
    if (!closable || containerHeight.value <= 0 || !headerHeight) {
      return {opacity: 1};
    }
    // 시트 위치는 영역 위에서부터의 y — 영역 바닥(=닫힘 위치)에 닿으면 완전히 사라진다
    const bottomEdge = containerHeight.value;
    return {
      opacity: interpolate(position.value, [bottomEdge - headerHeight, bottomEdge], [1, 0], Extrapolation.CLAMP),
    };
  }, [closable, headerHeight]);

  const renderHandle = useCallback(
    () => (
      <View onLayout={onHeaderLayout} style={styles.header}>
        {header}
      </View>
    ),
    [header, onHeaderLayout],
  );

  return (
    // 이 상자가 시트의 영역이다: 시트 바깥의 터치는 지도·거리뷰로 그대로 간다(box-none). 아래쪽 둥근 모서리는 여기서 자른다.
    // 닫히는 중에는 터치를 받지 않는다(흐려진 시트가 지도를 가로채지 않게).
    <Animated.View
      pointerEvents={closing ? 'none' : 'box-none'}
      onLayout={onAreaLayout}
      needsOffscreenAlphaCompositing={closable && Platform.OS === 'android'}
      style={[styles.area, {top: top - OVERDRAG_ROOM, bottom}, fadeStyle]}>
      {snapPoints === null ? (
        // 머리 부분 높이를 먼저 잰 뒤 시트를 띄운다 — 띄운 다음 접힘 위치가 바뀌며 한 번 더 움직이지 않게
        <View pointerEvents="none" style={styles.measure} onLayout={onHeaderLayout}>
          <View style={styles.header}>{header}</View>
        </View>
      ) : (
        <BottomSheet
          ref={sheet}
          index={initialIndex}
          snapPoints={snapPoints}
          animatedPosition={position}
          // 펼침(100%)은 top 까지. 그 위의 여유 공간으로는 고무줄처럼만 올라간다(detached 라야 잘리지 않는다)
          topInset={OVERDRAG_ROOM}
          detached
          enableDynamicSizing={false}
          enablePanDownToClose={closable}
          enableOverDrag
          animationConfigs={spring}
          gestureEventsHandlersHook={useSheetGestures}
          activeOffsetY={ACTIVE_OFFSET_Y}
          failOffsetX={FAIL_OFFSET_X}
          handleComponent={renderHandle}
          backgroundStyle={styles.background}
          onAnimate={onAnimate}
          onClose={onClosed}
          accessible={false}>
          {children}
        </BottomSheet>
      )}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  area: {position: 'absolute', left: 12, right: 12, overflow: 'hidden', borderBottomLeftRadius: radius.sheet, borderBottomRightRadius: radius.sheet},
  measure: {position: 'absolute', left: 0, right: 0, bottom: 0, opacity: 0},
  header: {backgroundColor: 'transparent'},
  // 배경은 아래로 더 늘린다: 위로 넘겨 당기는 동안 아래에 틈이 생기지 않게(아래 모서리는 area 가 자른다)
  background: {backgroundColor: colors.surface, borderRadius: radius.sheet, borderWidth: StyleSheet.hairlineWidth, borderColor: '#cfd6de', bottom: -OVERDRAG_ROOM},
});
