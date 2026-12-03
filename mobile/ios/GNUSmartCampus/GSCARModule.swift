import Foundation
import CoreMotion
import CoreLocation
import ARKit
import React

@objc(GSCARModule)
class GSCARModule: NSObject, CLLocationManagerDelegate {
  private let motionManager = CMMotionManager()
  /// 나침반 방향(휴대폰 위쪽이 가리키는 방위, 진북 기준 0~360). 나침반이 없으면(시뮬레이터 등) -1.
  private let locationManager = CLLocationManager()
  private var heading: Double = -1
  private var azimuth: Double = 0
  private var pitch: Double = 0
  private var roll: Double = 0

  @objc static func requiresMainQueueSetup() -> Bool { true }

  @objc func isARSupported(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    resolve(ARWorldTrackingConfiguration.isSupported)
  }

  @objc func getSensorData(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    resolve([
      "azimuth": azimuth,
      "pitch": pitch,
      "roll": roll,
      "heading": heading,
    ])
  }

  override init() {
    super.init()
    if motionManager.isDeviceMotionAvailable {
      motionManager.deviceMotionUpdateInterval = 0.1
      motionManager.startDeviceMotionUpdates(using: .xMagneticNorthZVertical, to: .main) { [weak self] motion, _ in
        guard let motion = motion else { return }
        self?.azimuth = motion.attitude.yaw * 180 / .pi
        self?.pitch = motion.attitude.pitch * 180 / .pi
        self?.roll = motion.attitude.roll * 180 / .pi
      }
    }
    // 지도 방향 표시용 나침반. 위치 권한(사용 중)은 앱이 이미 요청한다. 화면 방향은 세로 기준.
    if CLLocationManager.headingAvailable() {
      locationManager.delegate = self
      locationManager.headingFilter = 1
      locationManager.headingOrientation = .portrait
      locationManager.startUpdatingHeading()
    }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
    guard newHeading.headingAccuracy >= 0 else { return }
    // 진북을 쓸 수 없으면(위치 미확정) 자북으로 대신한다
    heading = newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading
  }
}
