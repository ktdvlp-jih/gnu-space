# 카메라 / AR 세션 생명주기

> 작성: 2026-11-29 (Phase 11) · 표기: **[확인]** 실행으로 검증 · **[미확인]** 검증 못 함 · **[미구현]**

## 1. 현재 구현 상태 (사실)

- "AR" 화면(`ARScreen`)은 **ARKit/ARCore 세션이 아니다.** Vision Camera 프리뷰 위에 GPS 위치 + 기기 방위각(회전 벡터 센서)으로 계산한 건물 마커를 겹쳐 그린다. 네이티브 모듈 `GSCARModule`(iOS Swift / Android Kotlin)은 센서값과 AR 지원 여부(`isARSupported`)만 제공한다 **[확인: 소스]**.
- 따라서 지금은 카메라 세션 소유자가 Vision Camera **하나뿐**이고, CLAUDE.md §12 의 "동시 소유 금지"를 위반할 경로가 없다.
- 실제 AR 세션(ARKit/ARCore) **[미구현]**: 설계 승인과 iOS·Android **실기기**가 필요하다(시뮬레이터는 카메라·모션 센서가 없다).

## 2. 이번에 고친 생명주기 결함

**결함:** `ARScreen` 이 `<Camera isActive />`(항상 true)였고 GPS `watchPosition`·센서도 항상 켜져 있었다. 하단 탭 네비게이터는 비활성 탭을 언마운트하지 않으므로, 사용자가 다른 탭에 있거나 앱이 백그라운드여도 카메라·GPS·센서가 계속 동작할 수 있었다(배터리·개인정보·카메라 점유 문제).

**수정:** `useSessionActive()` = `화면 포커스(useIsFocused) && AppState === 'active'`. 이 값으로 카메라 `isActive`, 위치 구독(`useUserLocation(true, active)`), 센서(`useSensors(active)`)를 제어한다. 판정 로직(`src/lib/sessionActive.ts`)은 단위 테스트 5건 통과 **[확인]**. 

**미확인:** 실제 기기에서 탭 전환·백그라운드·전화 수신 시 카메라가 해제되는지는 **[미확인]**(시뮬레이터에는 카메라가 없다). 타입체크는 통과했다.

## 3. 실제 AR 도입 시 설계안 (승인 필요, 미구현)

원칙: **순차 세션 전환** — 두 라이브러리가 같은 물리 카메라를 동시에 소유하지 않는다.

```
IDLE ──enter AR──▶ STOPPING_CAMERA ──(unmount + 해제 확인)──▶ STARTING_AR ──▶ AR_ACTIVE
AR_ACTIVE ──leave/background──▶ STOPPING_AR ──(pause + 해제 확인)──▶ IDLE ──▶ CAMERA_ACTIVE
```

- 전환은 단일 컨트롤러(상태 기계)가 직렬화한다. 전환 중 재진입 요청은 큐잉하지 않고 무시한다(중복 mount 방지).
- Vision Camera → AR: `Camera` 컴포넌트를 **unmount**하고 해제 완료를 확인한 뒤 AR 세션을 시작한다. AR → Camera: AR 세션 `pause/stop` 후 Camera 를 mount 한다.
- 앱 background 진입 시 두 세션 모두 정지, foreground 복귀 시 마지막 모드만 재시작한다.
- 권한: 거부·회수 시 세션을 시작하지 않고 설정 이동 UI 를 노출한다.
- iOS: `ARSession.pause()`, Android: `Session.pause()/close()`. 플랫폼별 해제 시점은 실기기에서 측정해 대기 시간(타임아웃)을 정한다.
- ARCore Geospatial/VPS 는 야외 전용이고 지원 지역 제한이 있다(경상국립대 가좌캠퍼스 지원 여부 **[미확인]**). 실내는 §4 참고.

**구현 전 승인 필요 사항:** (1) AR 세션이 정말 필요한가 — 현재 센서 기반 오버레이로 충분하면 보류 (2) 실기기 2종 확보 (3) ARCore/ARKit 라이선스·약관 확인.

## 4. 검증 체크리스트 (실기기)

| 항목 | iOS | Android |
|---|---|---|
| 권한 거부·회수 후 복귀 | [미확인] | [미확인] |
| 탭 전환 시 카메라·GPS 해제 | [미확인] | [미확인] |
| background → foreground 복귀 | [미확인] | [미확인] |
| 전화·시스템 카메라 점유 | [미확인] | [미확인] |
| (AR 도입 시) 세션 전환 중 검은 화면·점유 오류·메모리 | [미구현] | [미구현] |
