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
/**
 * 처음 띄울 때만 쓰는 더 빠른 스프링(역시 임계 감쇠 — 튕김 없음). 누르자마자 시트가 올라와야 반응이 빠르게 느껴진다.
 * 위 스프링(ω=19)은 다 붙기까지 약 0.5초, 이것(ω=28)은 약 0.3초. 끌다 놓을 때의 느낌은 위 스프링 그대로다.
 */
const OPEN_SPRING = {damping: 56, stiffness: 784, mass: 1, energyThreshold: 1e-6};
/**
 * 잰 머리 높이 기억(measureKey 별). 같은 모양의 시트를 다시 띄울 때 숨겨 재는 단계를 건너뛰고 바로 띄운다 —
 * 건물 시트는 건물을 누를 때마다 새로 뜨므로 매번 재면 그만큼 늦게 올라온다. 실제 높이가 다르면 띄운 뒤 다시 맞춘다.
 */
const headerCache = new Map<string, number>();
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
  /** 아래로 밀어서도 닫히는지(기본 closable 과 같다). false 면 close()(✕ 등)로만 닫히고, 밀면 가장 낮은 단계에서 멈춘다. */
  panDownToClose?: boolean;
  /**
   * 머리 부분보다 낮은 "미니" 단계의 높이(px, 머리의 윗부분만 보인다). 주면 단계가 미니(0) → 머리(1) → 펼침(2, …) 이 된다.
   * null 이면 아직 재는 중 — 잴 때까지 시트를 띄우지 않는다(띄운 뒤 단계 번호가 바뀌지 않게). undefined 면 미니 단계 없음.
   */
  peek?: number | null;
  /** 머리 높이를 기억해 둘 이름(같은 모양의 머리면 같은 이름). 주면 두 번째부터 재지 않고 바로 띄운다. */
  measureKey?: string;
  /** 처음 띄운 애니메이션이 끝났을 때(한 번) — 펼친 뒤에만 보이는 무거운 내용을 그때 그리는 데 쓴다 */
  onOpened?: () => void;
  onClosed?: () => void;
  /** 단계가 바뀌기 시작할 때(-1 닫힘, 0 접힘, 1 이상 펼침 단계)와 그 단계의 시트 높이('full' 이면 Infinity) */
  onIndexChange?: (index: number, height: number) => void;
  /**
   * 잠시 감춘다(다른 시트가 이 자리를 쓰는 동안). 내리지 않고 그대로 둔 채 보이지 않게·터치를 받지 않게만 한다 —
   * 다시 보일 때 단계·목록 스크롤·고른 칩이 그대로이고, 새로 띄우는 애니메이션 없이 바로 나타난다.
   */
  hidden?: boolean;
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
  {top, bottom, header, expanded, initialIndex = 0, closable = false, panDownToClose = closable, peek, measureKey, onOpened, onClosed, onIndexChange, hidden = false, children},
  ref,
) {
  const sheet = useRef<BottomSheet>(null);
  const index = useRef<number>(initialIndex);
  const [headerHeight, setHeaderHeight] = useState<number | null>(() => (measureKey ? headerCache.get(measureKey) ?? null : null));
  const [opened, setOpened] = useState(false);
  const [closing, setClosing] = useState(false);
  const position = useSharedValue(0);
  const containerHeight = useSharedValue(0);
  const spring = useBottomSheetSpringConfigs(SPRING);
  const openSpring = useBottomSheetSpringConfigs(OPEN_SPRING);

  // 배열 prop 을 매 렌더 새로 넘겨도 단계가 같으면 다시 계산하지 않는다
  const stagesKey = (Array.isArray(expanded) ? expanded : [expanded]).join(',');
  const hasPeek = peek !== undefined;
  const snapPoints = useMemo(() => {
    if (headerHeight === null || peek === null) {
      return null;
    }
    const stages = stagesKey.split(',').map(st => (st === 'full' ? ('100%' as const) : headerHeight + Number(st)));
    // 미니 단계는 머리보다 낮아야 한다(같거나 크면 의미가 없어 머리 높이에서 조금 뺀다)
    return peek === undefined ? [headerHeight, ...stages] : [Math.min(peek, headerHeight - 1), headerHeight, ...stages];
  }, [headerHeight, stagesKey, peek]);
  const lastIndex = (Array.isArray(expanded) ? expanded.length : 1) + (hasPeek ? 1 : 0);
  /** 손잡이 탭으로 돌아가는 단계: 미니가 있으면 머리(1) — 탭은 미니로 내려가지 않는다(내리기는 밀어서) */
  const restIndex = hasPeek ? 1 : 0;

  useImperativeHandle(
    ref,
    () => ({
      expand: () => sheet.current?.snapToIndex(lastIndex),
      collapse: () => sheet.current?.snapToIndex(0),
      toggle: () => sheet.current?.snapToIndex(index.current >= lastIndex || index.current < restIndex ? restIndex : index.current + 1),
      close: () => (closable ? sheet.current?.close() : sheet.current?.snapToIndex(0)),
    }),
    [closable, lastIndex, restIndex],
  );

  const onHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (measureKey) {
      headerCache.set(measureKey, h);
    }
    setHeaderHeight(prev => (prev === null || Math.abs(prev - h) > 1 ? h : prev));
  }, [measureKey]);
  const onChange = useCallback(() => {
    if (!opened) {
      setOpened(true);
      onOpened?.();
    }
  }, [opened, onOpened]);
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
    if (hidden) {
      return {opacity: 0};
    }
    if (!closable || containerHeight.value <= 0 || !headerHeight) {
      return {opacity: 1};
    }
    // 시트 위치는 영역 위에서부터의 y — 가장 낮은 단계에서 영역 바닥(=닫힘 위치)에 닿으면 완전히 사라진다
    const bottomEdge = containerHeight.value;
    const lowest = peek ?? headerHeight;
    return {
      opacity: interpolate(position.value, [bottomEdge - lowest, bottomEdge], [1, 0], Extrapolation.CLAMP),
    };
  }, [closable, headerHeight, hidden, peek]);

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
      pointerEvents={closing || hidden ? 'none' : 'box-none'}
      // 감춘 동안은 화면 읽기에서도 빠진다
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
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
          enablePanDownToClose={closable && panDownToClose}
          enableOverDrag
          animationConfigs={opened ? spring : openSpring}
          onChange={onChange}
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
