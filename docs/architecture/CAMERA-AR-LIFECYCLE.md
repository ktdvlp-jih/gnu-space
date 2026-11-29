# 카메라 / AR 세션 생명주기

> 작성: 2026-11-29 (Phase 11) · 표기: **[확인]** 실행으로 검증 · **[미확인]** 검증 못 함 · **[미구현]**

## 1. 현재 구현 상태 (사실)

- "AR" 화면(`ARScreen`)은 **ARKit/ARCore 세션이 아니다.** Vision Camera 프리뷰 위에 GPS 위치 + 기기 방위각(회전 벡터 센서)으로 계산한 건물 마커를 겹쳐 그린다. 네이티브 모듈 `GSCARModule`(iOS Swift / Android Kotlin)은 센서값과 AR 지원 여부(`isARSupported`)만 제공한다 **[확인: 소스]**.
- 따라서 지금은 카메라 세션 소유자가 Vision Camera **하나뿐**이고, CLAUDE.md §12 의 "동시 소유 금지"를 위반할 경로가 없다.
- 실제 AR 세션(ARKit/ARCore)은 §3 대로 **구현했으나 실기기 검증 전**이다(시뮬레이터는 카메라·모션 센서가 없다).

## 2. 이번에 고친 생명주기 결함

**결함:** `ARScreen` 이 `<Camera isActive />`(항상 true)였고 GPS `watchPosition`·센서도 항상 켜져 있었다. 하단 탭 네비게이터는 비활성 탭을 언마운트하지 않으므로, 사용자가 다른 탭에 있거나 앱이 백그라운드여도 카메라·GPS·센서가 계속 동작할 수 있었다(배터리·개인정보·카메라 점유 문제).

**수정:** `useSessionActive()` = `화면 포커스(useIsFocused) && AppState === 'active'`. 이 값으로 카메라 `isActive`, 위치 구독(`useUserLocation(true, active)`), 센서(`useSensors(active)`)를 제어한다. 판정 로직(`src/lib/sessionActive.ts`)은 단위 테스트 5건 통과 **[확인]**. 

**미확인:** 실제 기기에서 탭 전환·백그라운드·전화 수신 시 카메라가 해제되는지는 **[미확인]**(시뮬레이터에는 카메라가 없다). 타입체크는 통과했다.

## 3. 실제 AR 세션 (2026-11-29 설계 승인 후 구현)

운영 방향(사용자 결정): **위치 기반(지도)과 AR 두 모드를 운영하고, 앱 안에서 토글로 전환**한다.

### 구조

```
탭 "탐색" ── ModeToggle [위치 기반 | AR] ── 한 번에 하나만 마운트
                 ├─ 위치 기반: MapScreen
                 └─ AR: ARScreen ── 상태 기계(lib/arSession.ts) ── 카메라 소유자는 하나
                         ├─ native   : GSCARSessionView (iOS ARKit / Android ARCore)
                         └─ camera   : Vision Camera + 센서 오버레이(기존 방식, 폴백)
```

- **순차 전환:** AR → 지도 전환은 `ARScreen` 언마운트(세션 pause/close, 카메라·GPS·센서 해제)로 끝난다. 상태 기계는 단일 값이라 네이티브 뷰와 Vision Camera 가 동시에 마운트되는 조합이 없다. native → camera 는 반드시 `releasing`(아무도 카메라를 잡지 않음, `RELEASE_DELAY_MS`=300ms)을 거친다.
- **폴백:** AR 미지원·세션 오류 시 카메라+센서 모드로 자동 전환(사유를 상태바에 표시). 권한 거부는 폴백하지 않고 안내만 한다.
- **방위각:** iOS 는 `ARWorldTrackingConfiguration.worldAlignment = .gravityAndHeading`로 **절대 방위**를 얻는다. ARCore 는 월드 방향이 임의라 **상대 yaw** 를 내보내고, JS(`lib/arHeading.ts`)가 나침반으로 한 번 보정한다.
- **브리지 부하:** 포즈 이벤트는 10Hz 로 제한한다.
- **기능 플래그(`src/config/features.ts`):** iOS·Android **모두 켬**(2026-11-29 사용자 결정). 미지원·세션 오류 시 카메라+센서로 자동 폴백. ⚠ Android ARCore 뷰는 컴파일만 확인했고 실기기 렌더링은 미검증이라 검은 화면 위험이 남아 있다 — 문제가 보이면 플래그를 false 로 되돌린다.

### 구현 파일

| 계층 | 파일 |
|---|---|
| iOS 네이티브 | `ios/GNUSmartCampus/GSCARSessionView.swift`, `GSCARSessionViewManager.m` |
| Android 네이티브 | `android/.../ar/GSCARSessionView.kt`, `GSCARSessionViewManager.kt`(+ `GSCARPackage` 등록, 매니페스트 `com.google.ar.core=optional`) |
| JS | `native/GSCARSessionView.tsx`, `lib/arSession.ts`, `lib/arHeading.ts`, `screens/ExploreScreen.tsx`, `components/ModeToggle.tsx`, `screens/ARScreen.tsx` |

### ARCore Geospatial/VPS
야외 전용이며 캠퍼스 지원 여부 **[미확인]**. 도입하지 않았다. 실내는 INDOOR-USAGE.md 참고.

## 4. 검증 체크리스트 (실기기)

| 항목 | iOS | Android |
|---|---|---|
| 권한 거부·회수 후 복귀 | [미확인] | [미확인] |
| 탭 전환 시 카메라·GPS 해제 | [미확인] | [미확인] |
| background → foreground 복귀 | [미확인] | [미확인] |
| 전화·시스템 카메라 점유 | [미확인] | [미확인] |
| 네이티브 AR 세션 시작·카메라 영상 표시 | [미확인] | [미확인] (플래그 켜짐 — 첫 실기기 확인 대상) |
| 방위각 정확도(ARKit gravityAndHeading / ARCore+나침반 보정) | [미확인] | [미확인] |
| 지도 ↔ AR 토글 반복 시 검은 화면·점유 오류·메모리 | [미확인] | [미확인] |
| 컴파일 | [확인] 시뮬레이터 빌드 성공 | [확인] `compileDebugKotlin` 성공 |
| 토글·상태 기계·보정 로직 단위 테스트 | [확인] | [확인] |
