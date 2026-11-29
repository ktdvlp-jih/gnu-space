#import <React/RCTViewManager.h>

// 뷰 이름은 "GSCARSessionViewManager" 에서 "Manager" 를 뗀 "GSCARSessionView" 로 JS 에 노출된다.
@interface RCT_EXTERN_MODULE(GSCARSessionViewManager, RCTViewManager)

RCT_EXPORT_VIEW_PROPERTY(active, BOOL)
RCT_EXPORT_VIEW_PROPERTY(onTracking, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onPose, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onSessionError, RCTDirectEventBlock)

@end
