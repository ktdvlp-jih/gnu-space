export type AppStateName = 'active' | 'background' | 'inactive' | 'unknown' | 'extension';

/**
 * 카메라·위치·센서 같은 하드웨어 세션을 켜도 되는 조건.
 * 화면이 포커스되어 있고 앱이 foreground(active)일 때만 true.
 * 탭 네비게이터는 비활성 탭을 언마운트하지 않으므로, 이 조건이 없으면 다른 탭에서도
 * 카메라·GPS·센서가 계속 동작한다(CAMERA-AR-LIFECYCLE.md).
 */
export function isSessionActive(focused: boolean, appState: AppStateName): boolean {
  return focused && appState === 'active';
}
