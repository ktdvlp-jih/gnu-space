# Mobile 아키텍처

> 갱신: 2026-11-29 · Bare React Native **0.86**, React 19.2, TypeScript. Expo 아님.

| 영역 | 사용 | 비고 |
|---|---|---|
| 내비게이션 | React Navigation 7 (bottom-tabs + native-stack) | 탭: 탐색(토글: 위치 기반 / AR 현장 / AR 가상) / 건물 검색 / AI 검색 |
| 서버 상태 | TanStack Query 5 | 건물·층별 지도·주변 건물 |
| 클라이언트 상태 | Zustand 5 | 인증 토큰 등 |
| REST | Axios (`src/api/client.ts`) | `API_BASE_URL`(.env) 하나만 사용. 기본 `http://127.0.0.1:8080`(Android 에뮬 `10.0.2.2`). **AI 도 같은 서버** — `AI_BASE_URL` 은 제거됨 |
| AI 스트림 | XHR + SSE 파서 | [STREAMING-ARCHITECTURE](STREAMING-ARCHITECTURE.md) |
| 스타일 | StyleSheet(기존) + **Uniwind**(Tailwind 4, 무료 기능) | 점진 전환. 전환 완료: `BuildingListItem`·검색·건물 상세·층별 지도·AI 검색·지도(에러 화면)·탐색 토글. **StyleSheet 유지:** `ARScreen`·`VirtualARScreen`·`ArOverlay`(카메라/네이티브 뷰 위의 절대 위치·동적 좌표 스타일). 서드파티 컴포넌트(MapView 등)는 `className` 이 아니라 `style` 을 쓴다. 글자 크기는 줄 높이가 붙지 않도록 `text-[14px]` 같은 임의 값을 쓴다 `global.css` 는 `App.tsx` 에서 import |
| 지도 | react-native-maps | Android 는 Google Maps 키 필요(`GOOGLE_MAPS_API_KEY`), iOS 는 Apple Maps |
| 카메라 / AR | Vision Camera 5, 네이티브 AR 세션(ARKit/ARCore) | [CAMERA-AR-LIFECYCLE](CAMERA-AR-LIFECYCLE.md) |
| 가상 현장 | react-native-webview 14 + 네이버 거리뷰(키 설정 시) | [VIRTUAL-SITE](VIRTUAL-SITE.md) |

## 화면 → API

지도·검색·상세·층별 지도·AR 은 `/api/v1/buildings/**`, AI 검색은 `/api/v1/ai/search/rag/stream`. 응답 타입은 `src/types/building.ts` 이며 실제 응답과 필드 일치를 확인했다 **[확인]**.

## 알려진 사항

- **실기기에서는 localhost 를 쓸 수 없다.** `mobile/.env` 의 `API_BASE_URL` 을 PC 의 LAN IP 로 둔다(같은 Wi-Fi). 로컬 nginx/백엔드가 LAN 에서 접근 가능해야 한다(compose 는 기본 `127.0.0.1` 바인드).
- 테스트: `cd mobile && npm test`(Jest + `@react-native/jest-preset@0.86.0`, 네이티브 모듈 mock 은 `jest.setup.js`, CSS 는 `__mocks__/styleMock.js`).
- **AI 검색은 로그인이 필요하다.** AI 탭이 토큰 없을 때 로그인 폼을 보여 준다. 토큰은 보안 저장소(Keychain/Keystore)에 저장되어 앱을 다시 켜도 만료 전까지 유지된다. 다른 화면(지도·검색·상세·AR)은 로그인 없이 쓴다.
- 층별 지도 데이터는 3행뿐이고 `map_path` 가 `"TODO"` 라 실제 이미지가 없다.
