import UIKit
import ARKit
import React

/// ARKit 세션 + 카메라 영상을 그리는 네이티브 뷰 (Phase 11).
///
/// 카메라 소유 규칙(CLAUDE.md §12): 이 뷰가 마운트되어 있는 동안 Vision Camera 를 마운트하지 않는다.
/// JS 쪽 세션 컨트롤러가 순차 전환을 보장하고, 이 뷰는 `active=false` 또는 윈도우에서 제거될 때
/// 세션을 반드시 pause 한다.
///
/// `worldAlignment = .gravityAndHeading` 이면 월드 좌표가 x=동, y=위, z=남이라 카메라가 바라보는
/// 방향에서 "절대 방위각"을 얻을 수 있다(나침반 센서보다 시각-관성 융합으로 안정적).
@objc(GSCARSessionViewManager)
class GSCARSessionViewManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool { true }
  override func view() -> UIView! { GSCARSessionView() }
}

class GSCARSessionView: UIView, ARSessionDelegate {
  private let sceneView = ARSCNView()
  private var running = false
  private var lastPoseEmit: TimeInterval = 0
  private let poseInterval: TimeInterval = 0.1 // 10Hz — JS 브리지 부하 제한

  @objc var onTracking: RCTDirectEventBlock?
  @objc var onPose: RCTDirectEventBlock?
  @objc var onSessionError: RCTDirectEventBlock?

  @objc var active: Bool = false {
    didSet {
      if active != oldValue { applyActive() }
    }
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    sceneView.frame = bounds
    sceneView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    sceneView.automaticallyUpdatesLighting = false
    sceneView.session.delegate = self
    addSubview(sceneView)
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

  private func applyActive() {
    if active { startSession() } else { stopSession() }
  }

  private func startSession() {
    guard !running else { return }
    guard ARWorldTrackingConfiguration.isSupported else {
      onSessionError?(["code": "unsupported", "message": "이 기기는 ARKit 월드 트래킹을 지원하지 않습니다."])
      return
    }
    let config = ARWorldTrackingConfiguration()
    config.worldAlignment = .gravityAndHeading
    config.planeDetection = []
    sceneView.session.run(config, options: [.resetTracking, .removeExistingAnchors])
    running = true
  }

  private func stopSession() {
    guard running else { return }
    sceneView.session.pause()
    running = false
  }

  // 윈도우에서 빠지면(언마운트·화면 전환) 반드시 세션을 멈춘다 — 카메라 점유 해제.
  override func willMove(toWindow newWindow: UIWindow?) {
    super.willMove(toWindow: newWindow)
    if newWindow == nil { stopSession() }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil && active { startSession() }
  }

  deinit {
    sceneView.session.delegate = nil
    sceneView.session.pause()
  }

  // MARK: - ARSessionDelegate

  func session(_ session: ARSession, didUpdate frame: ARFrame) {
    let now = frame.timestamp
    guard now - lastPoseEmit >= poseInterval else { return }
    lastPoseEmit = now

    // 카메라는 -Z 방향을 본다. column 2 = +Z 축의 월드 좌표.
    let c2 = frame.camera.transform.columns.2
    // 월드: x=동, z=남(→ 북 = -z). 시선 f = -c2 → 동 = -c2.x, 북 = c2.z
    var azimuth = atan2(Double(-c2.x), Double(c2.z)) * 180 / .pi
    if azimuth < 0 { azimuth += 360 }
    let pitch = asin(max(-1, min(1, Double(-c2.y)))) * 180 / .pi
    let roll = Double(frame.camera.eulerAngles.z) * 180 / .pi
    onPose?(["azimuth": azimuth, "pitch": pitch, "roll": roll, "absolute": true])
  }

  func session(_ session: ARSession, cameraDidChangeTrackingState camera: ARCamera) {
    var state = "normal"
    var reason = ""
    switch camera.trackingState {
    case .notAvailable: state = "notAvailable"
    case .normal: state = "normal"
    case .limited(let r):
      state = "limited"
      switch r {
      case .initializing: reason = "initializing"
      case .excessiveMotion: reason = "excessiveMotion"
      case .insufficientFeatures: reason = "insufficientFeatures"
      case .relocalizing: reason = "relocalizing"
      @unknown default: reason = "unknown"
      }
    }
    onTracking?(["state": state, "reason": reason])
  }

  func session(_ session: ARSession, didFailWithError error: Error) {
    running = false
    let code = (error as? ARError)?.code
    let kind: String = code == .cameraUnauthorized ? "permissionDenied" : "failed"
    onSessionError?(["code": kind, "message": error.localizedDescription])
  }

  func sessionWasInterrupted(_ session: ARSession) {
    onTracking?(["state": "interrupted", "reason": ""])
  }

  func sessionInterruptionEnded(_ session: ARSession) {
    // 인터럽션(전화·멀티태스킹) 종료 후에는 방향 기준이 어긋날 수 있어 트래킹을 재설정한다.
    if active {
      let config = ARWorldTrackingConfiguration()
      config.worldAlignment = .gravityAndHeading
      session.run(config, options: [.resetTracking, .removeExistingAnchors])
    }
  }
}
