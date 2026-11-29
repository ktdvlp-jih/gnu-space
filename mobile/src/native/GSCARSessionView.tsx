import {requireNativeComponent, StyleProp, ViewStyle} from 'react-native';

export interface ArPoseEvent {
  azimuth: number; // 0~360 (absolute=true 면 북쪽 기준)
  pitch: number;
  roll: number;
  absolute: boolean;
}

export interface ArTrackingEvent {
  state: 'normal' | 'limited' | 'notAvailable' | 'interrupted';
  reason: string;
}

export interface ArSessionErrorEvent {
  code: 'unsupported' | 'permissionDenied' | 'failed';
  message: string;
}

interface Props {
  style?: StyleProp<ViewStyle>;
  /** false 면 세션을 pause 하고 카메라를 놓는다 */
  active: boolean;
  onPose?: (e: {nativeEvent: ArPoseEvent}) => void;
  onTracking?: (e: {nativeEvent: ArTrackingEvent}) => void;
  onSessionError?: (e: {nativeEvent: ArSessionErrorEvent}) => void;
}

/** 네이티브 AR 세션 뷰(iOS ARKit / Android ARCore). 카메라 영상을 직접 그린다. */
export const GSCARSessionView =
  requireNativeComponent<Props>('GSCARSessionView');
