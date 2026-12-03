import {useMemo, useRef} from 'react';
import {Animated, LayoutAnimation, PanResponder, type PanResponderGestureState} from 'react-native';
import {swipeDirection} from '../lib/swipe';

interface Options {
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
}

/**
 * 바닥 시트를 손으로 밀어 펼치고 접는다(잠금 해제하듯). `panHandlers` 는 시트의 머리 부분(손잡이·제목 줄)에,
 * `dragStyle` 은 시트를 감싼 Animated.View 에 붙인다 — 끄는 동안 시트가 손가락을 따라오고, 떼면 상태가 바뀐다.
 */
export function useSheetSwipe(options: Options) {
  const translate = useRef(new Animated.Value(0)).current;
  const latest = useRef(options);
  latest.current = options;

  const responder = useMemo(() => {
    const vertical = (g: PanResponderGestureState) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx);
    const settle = () => Animated.spring(translate, {toValue: 0, useNativeDriver: true, bounciness: 4}).start();
    return PanResponder.create({
      // 머리 부분의 빈 곳을 짚으면 바로 잡는다(아래 화면의 드래그가 가로채지 않게). 버튼은 버튼이 먼저 받는다.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => vertical(g),
      // 버튼 위에서 시작했어도 세로로 끌면 시트가 가져온다
      onMoveShouldSetPanResponderCapture: (_e, g) => vertical(g),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        // 위로는 살짝만, 아래로는 더 따라온다
        translate.setValue(Math.max(-28, Math.min(160, g.dy * (g.dy < 0 ? 0.35 : 0.7))));
      },
      onPanResponderRelease: (_e, g) => {
        const direction = swipeDirection(g.dy, g.vy);
        if (direction) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          if (direction === 'up') {
            latest.current.onSwipeUp?.();
          } else {
            latest.current.onSwipeDown?.();
          }
        }
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [translate]);

  return {panHandlers: responder.panHandlers, dragStyle: {transform: [{translateY: translate}]}};
}
