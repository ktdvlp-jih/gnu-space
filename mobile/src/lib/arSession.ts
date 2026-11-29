/**
 * AR 화면의 카메라 소유자 상태 기계 (CLAUDE.md §12: 순차 세션 전환).
 *
 * 상태는 단일 값이라 "네이티브 AR 뷰"와 "Vision Camera"가 동시에 마운트되는 조합이
 * 구조적으로 존재하지 않는다. 한쪽에서 다른 쪽으로 가려면 반드시 `releasing`(아무도
 * 카메라를 잡지 않는 상태)을 거친다.
 *
 *   resolving ─▶ native ──(오류)──▶ releasing ──(해제 대기 후)──▶ camera
 *        └────────────────────────────────────────────────────▶ camera
 *   native ──(권한 거부)──▶ denied
 */
export type ArPhase = 'resolving' | 'native' | 'releasing' | 'camera' | 'denied';

export interface ArState {
  phase: ArPhase;
  /** 네이티브 AR 을 포기하고 카메라 모드로 간 이유(화면 표시용) */
  fallbackReason: string | null;
}

export type ArEvent =
  | {type: 'SUPPORT_RESOLVED'; supported: boolean; enabled: boolean}
  | {type: 'NATIVE_ERROR'; code: string; message?: string}
  | {type: 'RELEASED'};

export const AR_INITIAL: ArState = {phase: 'resolving', fallbackReason: null};

/** 네이티브 뷰 언마운트 후 카메라 리소스가 해제되기를 기다리는 시간. 실기기에서 측정해 조정한다. */
export const RELEASE_DELAY_MS = 300;

export function arReducer(state: ArState, event: ArEvent): ArState {
  switch (event.type) {
    case 'SUPPORT_RESOLVED':
      if (state.phase !== 'resolving') {
        return state;
      }
      return event.supported && event.enabled
        ? {phase: 'native', fallbackReason: null}
        : {
            phase: 'camera',
            fallbackReason: event.enabled ? '이 기기는 AR 을 지원하지 않습니다' : null,
          };
    case 'NATIVE_ERROR':
      if (state.phase !== 'native') {
        return state; // 이미 해제 중이거나 카메라 모드면 무시 (중복 이벤트)
      }
      if (event.code === 'permissionDenied') {
        return {phase: 'denied', fallbackReason: '카메라 권한이 필요합니다'};
      }
      return {
        phase: 'releasing',
        fallbackReason: event.message ?? 'AR 세션을 시작하지 못했습니다',
      };
    case 'RELEASED':
      return state.phase === 'releasing' ? {...state, phase: 'camera'} : state;
    default:
      return state;
  }
}
