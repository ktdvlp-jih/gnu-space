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

## 바텀시트 — 공통 `ui/CampusSheet.tsx` (2026-12-04)

건물 정보(`components/BuildingSheet.tsx`)·주변 건물(`components/NearbyPanel.tsx`)·AR 가상(`screens/VirtualARScreen.tsx`) 시트가 모두 같은 컴포넌트를 쓴다. 시트마다 다른 것은 내용·펼침 높이·닫힘 여부뿐이다.

| 라이브러리 | 버전 | 비고 |
|---|---|---|
| `@gorhom/bottom-sheet` | 5.2.14 (MIT) | 스냅·속도·저항·스크롤 연동 |
| `react-native-reanimated` | 4.7.2 (MIT) | 4.8.0 은 RN 0.87 이상만 지원 |
| `react-native-worklets` | 0.13.2 (MIT) | `babel.config.js` 의 **마지막** 플러그인 |
| `react-native-gesture-handler` | 2.33.1 (MIT) | 3.x 와 bottom-sheet 의 호환은 확인하지 못해 2.x. `App.tsx` 의 `GestureHandlerRootView` |

| 시트 | 접힘 | 펼침 | 닫힘 |
|---|---|---|---|
| 건물 정보 | 머리(건물명·편의시설·길찾기/AR) | 모드 전환 아래까지(층별 안내 목록 스크롤) | 있음(아래로 밀기·✕) |
| 주변 건물 | 제목 줄 | 중간: 칩 + 카드 한 줄 남짓 → 전체: 모드 전환 아래까지(목록 전체 세로 스크롤) | 없음 |
| AR 가상 | 제목 줄 | 가로 카드/위치 칩 한 줄(거리뷰를 가리지 않게) | 없음 |

- 끌기: 손가락을 1:1 로 따라온다. 끌기가 인식되기까지의 8px 은 빼서 잡는 순간 튀지 않는다. 끝을 넘기면 고무줄 저항. 애니메이션 중에 잡으면 그 자리에서 이어진다.
- 놓을 때 판정(`lib/sheetRelease.ts`, 단위 테스트 `__tests__/sheetRelease.test.ts`): 놓는 순간의 위치와 마지막 움직임 방향으로 정한다.
  - 마지막 움직임이 되돌리는 방향이면(반대로 8px 이상) 원래 단계로 돌아간다. 속도로 넘어가지 않는다.
  - 같은 방향으로 간격의 25%(24~96px) 이상 끌었거나 400px/s 이상으로 튕기면 한 단계 넘어간다(펼침→접힘→닫힘).
  - 시트가 6px 도 움직이지 않았는데 400px/s 이상이면(짧고 빠른 튕김: 손가락 이동이 끌기가 인식되는 순간 한꺼번에 들어와 이동이 0 으로 남는다 — iOS 시뮬레이터 20pt/40ms 에서 재현) 속도 방향으로 한 단계 넘어간다.
  - 놓는 속도(`releaseVelocity`): 제스처 라이브러리 값을 손가락 이동 표본으로 잰 추정으로 보완한다. Android 에서 라이브러리 속도가 0 으로 오는 경우(에뮬레이터 측정: 32번 중 6번, 주로 목록 위에서 시작한 튕김)와 손가락을 멈췄다 놓았는데 반대 방향 값이 오는 경우(-476, +363)가 있었다. 규칙: 손가락을 멈췄다 놓았으면(마지막 이동이 60ms 보다 오래전) 0, 움직이는 중이면 방향이 다를 때 추정, 같을 때 둘 중 큰 값. 이동 표본이 없거나 시트가 거의 안 움직였으면 라이브러리 값.
  - 단계가 셋 이상이면 끝까지 끌어 지나친 단계를 기준으로 같은 규칙을 쓴다. 손잡이 탭은 다음 단계로, 가장 높은 단계에서는 접힘으로 순환한다(주변 건물: 접힘 → 중간 → 전체 → 접힘).
  - 이전의 '놓는 속도 2배 반영'은 없앴다.
- 스프링: damping 38 / stiffness 361 / mass 1(임계 감쇠), 놓는 속도는 목표 쪽일 때만 이어받는다(최대 3000px/s).
- 닫힘: 접힘 → 영역 바닥 사이에서 위치에 따라 시트 전체(바깥 상자 하나)가 흐려진다. 되돌리면 다시 선명해진다. 닫히는 중에는 터치를 받지 않고, 다 사라진 뒤 `onClosed`(건물 선택 해제 → 주변 건물 시트·방향 부채꼴 복구).
- 시트를 띄우기 전에 머리 부분 높이를 먼저 잰다(띄운 뒤 접힘 위치가 바뀌며 한 번 더 움직이지 않게).
- 성능: 끌기·판정·애니메이션은 UI 스레드. 끄는 동안 React 상태를 바꾸지 않는다(단계가 바뀌기 시작할 때 한 번 `onIndexChange`). 배경은 불투명하고, 시트 안 카드는 그림자 대신 테두리. 건물 시트가 열려 있으면 주변 건물 시트는 내리고(마운트 해제) 나침반 갱신을 멈춘다. 지도 마커는 건물·라벨·선택이 바뀔 때만 다시 만든다.
- 바텀시트 안의 버튼은 `@gorhom/bottom-sheet` 의 `TouchableOpacity`(`PillButton`·`Chip` 의 `touchable` 속성), 가로 스크롤은 `react-native-gesture-handler` 의 `ScrollView`/`FlatList`. Android 에서는 이 `TouchableOpacity` 의 `style` 이 안쪽 뷰에만 적용되므로 배치는 감싼 `View` 로 준다.
- AR 가상 시트는 거리뷰·드래그 회전 영역 밖(형제)에 둔다 — 시트를 미는 동안 배경이 따라 돌지 않게.
- 개발 빌드에서는 놓을 때마다 `[sheet] release {...}`(시작·놓은 위치·끌기 인식까지 이동(offset)·손가락 전체 이동(finger)·라이브러리 속도(velocity)·판정에 쓴 속도(used)·마지막 방향·목표)를 로그로 남긴다. `release - start = finger - offset` 이면 손가락을 1:1 로 따라온 것이다. iOS 는 `simctl spawn <기기> log stream --predicate 'eventMessage CONTAINS "[sheet]"'`, Android 는 `adb logcat -s ReactNativeJS`.
- 새 네이티브 모듈·babel 설정이 들어갔으므로 개발 중에는 Metro 를 `--reset-cache` 로 다시 띄우고 앱을 다시 빌드한다.
