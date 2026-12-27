#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(GSCARModule, NSObject)

RCT_EXTERN_METHOD(isARSupported:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getSensorData:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(setLocation:(double)latitude longitude:(double)longitude)

@end
