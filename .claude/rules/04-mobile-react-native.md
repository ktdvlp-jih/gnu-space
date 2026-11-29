---
paths:
  - "mobile/**/*"
---

# React Native Mobile Rules

- 기존 Bare React Native + TypeScript 앱과 네이티브 설정을 유지한다. Expo 전환은 별도 승인 없이는 하지 않는다.
- 현재 실제 설치된 RN, React, Node 및 네이티브 라이브러리 버전을 package.json과 lockfile에서 확인한다.
- 화면 전체 구조, navigation, Zustand, TanStack Query, Axios, NativeWind 설정을 요청 범위 밖에서 바꾸지 않는다.
- Backend 호출은 `API_BASE_URL`, AI 호출도 `API_BASE_URL` 의 `/api/v1/ai/*`(NestJS 경유)로 기존 API Client 패턴을 따른다.
- 서버 응답 타입은 실제 OpenAPI/DTO/응답을 기준으로 한다. 추측으로 타입을 만들지 않는다.
- 로딩, 빈 결과, 오류, 권한 거부, 네트워크 오류 상태를 고려한다.
- 위치·카메라 권한은 iOS와 Android 플랫폼별 기존 설정을 확인한 후 수정한다.
- API 서버 URL을 실기기에서 localhost로 하드코딩하지 않는다.
- 지도 좌표, 카메라, AR 등의 네이티브 기능은 시뮬레이터와 실기기 지원 범위를 구분해 보고한다.
- UI 변경과 무관한 API 계약·DB 구조 변경을 모바일에서 임의로 해결하지 않는다.
