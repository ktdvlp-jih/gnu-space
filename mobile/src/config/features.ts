import {Platform} from 'react-native';

/**
 * 네이티브 AR 세션(ARKit/ARCore) 사용 여부.
 *
 * - iOS: 켬. ARKit(ARSCNView)은 표준 구성이며 `isARSupported` 가 false 면 자동으로 카메라+센서 모드가 된다.
 * - Android: **끔(기본)**. ARCore 뷰는 구현·컴파일은 되어 있으나 실기기 렌더링 검증 전이다.
 *   검은 화면 위험이 있어 실기기에서 확인한 뒤 true 로 바꾼다(docs/architecture/CAMERA-AR-LIFECYCLE.md).
 */
export const NATIVE_AR_ENABLED: boolean = Platform.OS === 'ios';
