import Foundation
import CoreMotion
import CoreLocation
import ARKit
import React

/// 센서 값(AR 현장 폴백·지도 방향 표시). Android GSCARModule 과 같은 계약.
///
/// - azimuth: **뒤 카메라가 바라보는 방향**(진북 기준 0~360, 시계방향). 세워 들면 카메라 방향, 눕히면 휴대폰 위쪽.
///   예전에는 `attitude.yaw` 를 그대로 썼는데, 이 기준계(xMagneticNorthZVertical)의 yaw 는 기기 **x 축**(오른쪽)이
///   북쪽일 때 0 이고 **반시계**로 늘어나 방위와 90° 어긋나고 방향도 반대였다.
/// - heading: 휴대폰 위쪽 방향(CLHeading, 진북 — 없으면 자북). 지도 방향 표시용. 나침반이 없으면 -1.
/// - 자북 → 진북: CLHeading 의 trueHeading − magneticHeading(편각)을 더한다(진주 약 −8°).
/// - valid: 센서 값을 한 번이라도 받았는가.
@objc(GSCARModule)
class GSCARModule: NSObject, CLLocationManagerDelegate {
  private let motionManager = CMMotionManager()
  private let locationManager = CLLocationManager()
  private var heading: Double = -1
  /// 자북 기준 카메라 방향(도). 편각은 getSensorData 에서 더한다
  private var cameraHeadingMag: Double = 0
  private var declination: Double = 0
  private var hasSample = false
  /// 회전 행렬 방향(true = 기준계→기기). 기기가 충분히 기울었을 때 한 번 정하고 기억한다(눕힌 상태에서는 구분할 수 없다).
  private var refToDevice: Bool?
  private var pitch: Double = 0
  private var roll: Double = 0

  @objc static func requiresMainQueueSetup() -> Bool { true }

  @objc func isARSupported(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    resolve(ARWorldTrackingConfiguration.isSupported)
  }

  @objc func getSensorData(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    resolve([
      "azimuth": GSCARModule.wrap360(cameraHeadingMag + declination),
      "pitch": pitch,
      "roll": roll,
      "heading": heading,
      "valid": hasSample,
    ])
  }

  /// Android 와 같은 계약(편각 계산용 위치). iOS 는 CLHeading 으로 편각을 구하므로 받기만 한다.
  @objc func setLocation(_ latitude: Double, longitude: Double) {}

  override init() {
    super.init()
    if motionManager.isDeviceMotionAvailable {
      // AR 라벨이 0.1초마다 방위 평균을 쓰므로 그보다 충분히 자주 받는다
      motionManager.deviceMotionUpdateInterval = 1.0 / 30.0
      motionManager.startDeviceMotionUpdates(using: .xMagneticNorthZVertical, to: .main) { [weak self] motion, _ in
        guard let self = self, let motion = motion else { return }
        self.cameraHeadingMag = self.cameraHeading(motion)
        self.pitch = motion.attitude.pitch * 180 / .pi
        self.roll = motion.attitude.roll * 180 / .pi
        self.hasSample = true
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
    if newHeading.trueHeading >= 0 {
      // 편각(진북 − 자북, −180~180)
      declination = (newHeading.trueHeading - newHeading.magneticHeading + 540).truncatingRemainder(dividingBy: 360) - 180
    }
  }

  /// 자북 기준 카메라 방향(도). 기준계: X = 자북, Y = 서, Z = 위.
  /// CMRotationMatrix 가 기준계→기기(v기기 = R·v기준)인지 그 반대인지는 문서가 분명하지 않아,
  /// 같은 순간의 중력(기기 좌표)과 비교해 실제 방향을 고른다(기준계 아래 (0,0,−1) 을 옮긴 값이 중력과 같아야 한다).
  /// 휴대폰을 눕히면 두 경우가 같아 보여 구분할 수 없으므로, 기울었을 때 한 번 정한 값을 계속 쓴다.
  func cameraHeading(_ motion: CMDeviceMotion) -> Double {
    let m = motion.attitude.rotationMatrix
    let g = motion.gravity
    // v기기 = R·v기준 이면 중력 = −(m13, m23, m33), v기준 = R·v기기 이면 중력 = −(m31, m32, m33)
    let errCol = abs(g.x + m.m13) + abs(g.y + m.m23) + abs(g.z + m.m33)
    let errRow = abs(g.x + m.m31) + abs(g.y + m.m32) + abs(g.z + m.m33)
    if refToDevice == nil && abs(errCol - errRow) > 0.3 {
      refToDevice = errCol < errRow
    }
    // 정하기 전에는 기준계→기기로 본다(Apple pARk 예제의 사용법)
    let useRefToDevice = refToDevice ?? true
    // 기기 축을 기준계로: 뒤 카메라(0,0,−1), 휴대폰 위쪽(0,1,0). (북, 서) 성분 → 동 = −서
    let cam: (n: Double, w: Double)
    let top: (n: Double, w: Double)
    if useRefToDevice {
      cam = (-m.m31, -m.m32) // Rᵀ·(0,0,−1)
      top = (m.m21, m.m22) // Rᵀ·(0,1,0)
    } else {
      cam = (-m.m13, -m.m23) // R·(0,0,−1)
      top = (m.m12, m.m22) // R·(0,1,0)
    }
    return GSCARModule.viewHeading(camE: -cam.w, camN: cam.n, topE: -top.w, topN: top.n)
  }

  /// 카메라 축이 수평에 가까우면(세워 듦) 카메라 방향, 수직에 가까우면(눕힘) 휴대폰 위쪽 방향. 사이는 섞는다(Android 와 같음).
  static func viewHeading(camE: Double, camN: Double, topE: Double, topN: Double) -> Double {
    let camLen = hypot(camE, camN)
    let topLen = hypot(topE, topN)
    let w = min(1, max(0, (camLen - 0.35) / 0.35))
    let e = (camLen > 1e-6 ? w * camE / camLen : 0) + (topLen > 1e-6 ? (1 - w) * topE / topLen : 0)
    let n = (camLen > 1e-6 ? w * camN / camLen : 0) + (topLen > 1e-6 ? (1 - w) * topN / topLen : 0)
    return atan2(e, n) * 180 / .pi
  }

  static func wrap360(_ d: Double) -> Double {
    let r = d.truncatingRemainder(dividingBy: 360)
    return r < 0 ? r + 360 : r
  }
}
