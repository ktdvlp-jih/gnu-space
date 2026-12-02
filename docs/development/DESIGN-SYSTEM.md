# 모바일 디자인 시스템

> 기준 시안: claude.ai 디자인 캔버스 "GNU SPACE – 탐색 화면 시안"(7화면, 2026-12-02 반영). 시안은 HTML 이고 앱은 React Native 로 다시 구현했다.

## 토큰 — `mobile/src/theme/tokens.ts`
| 항목 | 값 |
|---|---|
| 색 | 주색 `#0B57B5`, 강조 `#2F80ED`, 연한 주색 `#E8F0FB`, 배경 `#F6F8FB`, 본문 `#111827`, 보조 `#6B7280`, 선택 칩 `#111827` |
| 라운드 | 시트 28, 카드 20, 사진 14, 버튼·칩·탭 캡슐(999) |
| 글꼴 | Pretendard Medium/SemiBold/Bold/ExtraBold. 굵기는 `fontWeight` 가 아니라 `fontFamily` 로 고른다(Android 는 파일 이름으로만 찾는다) |
| 터치 | 44px 이상 |

## 공용 컴포넌트 — `mobile/src/ui/`
- `AppText`(굵기·크기·색), `Glass`(유리 패널), `Chip`, `PillButton`, `BuildingPhoto`, `FloatingTabBar`, `useFloatingInsets`(떠 있는 탭바·안전 영역 여백).
- 화면 위 요소(세그먼트·버튼 묶음·시트·탭바)는 지도·카메라 위에 떠 있다. 화면은 `useFloatingInsets().aboveTabBar` 만큼 아래를 비운다.

## 유리(블러)
- `@react-native-community/blur` 4.4.1(MIT). iOS 는 실제 블러 + 흰 70% 막.
- Android 는 지도(네이티브 표면) 위 블러가 불안정해 흰 94% 배경으로 대신한다(의도된 차이).

## 글꼴 — Pretendard 1.3.9 (SIL OFL 1.1)
- 파일: `mobile/src/assets/fonts/`(4개 굵기 + `Pretendard-LICENSE.txt`). 출처: github.com/orioncactus/pretendard 릴리스.
- 연결: `mobile/react-native.config.js` → `npx react-native-asset` 이 iOS(Info.plist `UIAppFonts`, Xcode 리소스)와 Android(`android/app/src/main/assets/fonts`)에 복사·등록한다(`link-assets-manifest.json` 이 기록).
- 아직 Pretendard 를 쓰지 않는 화면: 층별 내부 지도·층별 도식·거리뷰(별도 화면), 네이티브 헤더 제목 외 일부 문구.

## 사진
- 건물 사진은 Flickr 75px 썸네일이라 `lib/photo.ts` 가 큰 크기(`_q` 150px, `_b` 1024px)를 요청하고 실패하면 원래 주소로 되돌린다.

## 참고: iOS ATS
- `Info.plist` 의 `NSAllowsArbitraryLoadsInWebContent = true` 는 네이버 거리뷰가 `http://panorama.map.naver.com` 을 쓰기 때문이다(WebView 안에서만 허용). 글꼴 연결 도구가 plist 를 다시 쓰면서 주석이 사라져 여기에 남긴다.
