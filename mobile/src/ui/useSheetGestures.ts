import {useCallback} from 'react';
import {runOnJS, useSharedValue} from 'react-native-reanimated';
import {
  ANIMATION_SOURCE,
  ANIMATION_STATUS,
  useBottomSheetInternal,
  useGestureEventsHandlersDefault,
  type GestureEventHandlerCallbackType,
  type GestureEventsHandlersHookType,
} from '@gorhom/bottom-sheet';
import {EMPTY_TRACK, releaseVelocity, resolveRelease, trackDirection, trackVelocity, type SheetDirection, type VelocityTrack} from '../lib/sheetRelease';

/** 스프링에 넘기는 놓는 속도의 상한(px/s) — 아주 빠른 튕김에서 단계를 크게 지나치지 않게 */
const MAX_RELEASE_VELOCITY = 3000;

function logRelease(info: Record<string, number | string>) {
  console.log('[sheet] release', JSON.stringify(info));
}

/**
 * 모든 바텀시트가 쓰는 `gestureEventsHandlersHook`. UI 스레드(worklet)에서 실행된다.
 * - 끄는 동안: 라이브러리 기본 처리(손가락 1:1, 목록 스크롤 연동, 끝을 넘기면 고무줄)를 쓰되,
 *   끌기가 인식되기까지 움직인 거리(activeOffsetY)를 빼서 잡는 순간 시트가 튀지 않게 한다.
 * - 놓을 때: 라이브러리의 '위치+속도에 가장 가까운 단계' 대신 `resolveRelease`(시작 단계·놓은 위치·마지막 움직임 방향)로 정한다.
 */
export const useSheetGestures: GestureEventsHandlersHookType = () => {
  const {handleOnStart: baseOnStart, handleOnChange: baseOnChange, handleOnFinalize} = useGestureEventsHandlersDefault();
  const {animatedPosition, animatedAnimationState, animatedDetentsState, enablePanDownToClose, animateToPosition} = useBottomSheetInternal();
  const drag = useSharedValue({startPosition: 0, offset: 0, direction: 0 as SheetDirection, extreme: 0});
  // 손가락 속도 추정(놓을 때 라이브러리 속도가 0 으로 오는 경우 보완)
  const speed = useSharedValue<VelocityTrack>(EMPTY_TRACK);

  const handleOnStart = useCallback<GestureEventHandlerCallbackType>(
    (source, payload) => {
      'worklet';
      // 애니메이션 중에 잡았으면 그 애니메이션이 가던 단계를 시작 단계로 본다(시트는 지금 위치에서 이어서 움직인다)
      const animation = animatedAnimationState.get();
      const startPosition =
        animation.status === ANIMATION_STATUS.RUNNING && animation.nextPosition !== undefined ? animation.nextPosition : animatedPosition.value;
      drag.value = {startPosition, offset: payload.translationY, direction: 0, extreme: 0};
      speed.value = trackVelocity(EMPTY_TRACK, 0, Date.now());
      baseOnStart(source, {...payload, translationY: 0});
    },
    [baseOnStart, animatedAnimationState, animatedPosition, drag, speed],
  );

  const handleOnChange = useCallback<GestureEventHandlerCallbackType>(
    (source, payload) => {
      'worklet';
      const state = drag.value;
      const translationY = payload.translationY - state.offset;
      const next = trackDirection({direction: state.direction, extreme: state.extreme}, translationY);
      speed.value = trackVelocity(speed.value, translationY, Date.now());
      if (next.direction !== state.direction || next.extreme !== state.extreme) {
        drag.value = {...state, direction: next.direction, extreme: next.extreme};
      }
      baseOnChange(source, {...payload, translationY});
    },
    [baseOnChange, drag, speed],
  );

  const handleOnEnd = useCallback<GestureEventHandlerCallbackType>(
    (source, payload) => {
      'worklet';
      const {detents, closedDetentPosition} = animatedDetentsState.get();
      if (detents === undefined || detents.length === 0 || closedDetentPosition === undefined) {
        return;
      }
      const state = drag.value;
      const positions = enablePanDownToClose ? [...detents, closedDetentPosition] : detents.slice();
      const releasePosition = animatedPosition.value;
      const velocityY = releaseVelocity(payload.velocityY, speed.value, Date.now(), releasePosition - state.startPosition);
      const target = resolveRelease({
        detents: positions,
        startPosition: state.startPosition,
        releasePosition,
        velocity: velocityY,
        lastDirection: state.direction,
      });
      if (__DEV__) {
        runOnJS(logRelease)({
          source,
          start: Math.round(state.startPosition),
          release: Math.round(releasePosition),
          // 끌기가 인식될 때까지 움직인 거리와 손가락 전체 이동 — release-start 가 (finger-offset)과 같으면 1:1 로 따라온 것
          offset: Math.round(state.offset),
          finger: Math.round(payload.translationY),
          velocity: Math.round(payload.velocityY),
          // 손가락 속도 추정을 반영한 값(라이브러리 속도가 0 으로 온 경우 다르다)
          used: Math.round(velocityY),
          last: state.direction,
          target: Math.round(target),
        });
      }
      if (target === releasePosition) {
        return;
      }
      // 놓는 속도는 목표 쪽으로 움직이고 있을 때만 이어받는다(되돌아갈 때 반대 속도로 튀지 않게)
      const toward = target > releasePosition ? 1 : -1;
      const velocity = velocityY * toward > 0 ? Math.max(-MAX_RELEASE_VELOCITY, Math.min(MAX_RELEASE_VELOCITY, velocityY)) : 0;
      animateToPosition(target, ANIMATION_SOURCE.GESTURE, velocity);
    },
    [animatedDetentsState, animatedPosition, enablePanDownToClose, animateToPosition, drag, speed],
  );

  return {handleOnStart, handleOnChange, handleOnEnd, handleOnFinalize};
};
