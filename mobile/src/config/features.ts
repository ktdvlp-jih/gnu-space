import {Platform} from 'react-native';

/**
 * 네이티브 AR 세션(ARKit/ARCore) 사용 여부.
 *
 * - iOS/Android 모두 켬(2026-11-29 사용자 결정). `isARSupported` 가 false 이거나 세션 오류가
 *   나면 자동으로 카메라+센서 모드로 폴백한다.
 * - ⚠ Android ARCore 뷰는 컴파일만 확인했고 실기기 렌더링은 미검증이다. 검은 화면이 나오면
 *   이 값을 false 로 되돌린다(docs/architecture/CAMERA-AR-LIFECYCLE.md).
 */
export const NATIVE_AR_ENABLED: boolean = Platform.OS === 'ios' || Platform.OS === 'android';
