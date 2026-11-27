import Foundation
import CoreMotion
import ARKit
import React

@objc(GSCARModule)
class GSCARModule: NSObject {
  private let motionManager = CMMotionManager()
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
  }
}
