# GNUMap2 기술 스택

> 2018년 경상대학교 소프트웨어 설계 및 프로젝트 졸업작품  
> 앱 이름: **경상대MAP**

---

## 앱 기본 정보

| 항목 | 값 |
|------|-----|
| 패키지명 | `com.example.jeon.myapplication` |
| 버전 | 1.0 (`versionCode` 1) |
| 언어 | Java (Kotlin 미사용) |
| 모듈 | 단일 모듈 (`app`) |

---

## Android 플랫폼

| 항목 | 버전 | 대응 OS |
|------|------|---------|
| minSdk | 21 | Android 5.0 (Lollipop) |
| targetSdk | 27 | Android 8.1 (Oreo) |
| compileSdk | 27 | Android 8.1 (Oreo) |
| MultiDex | 사용 | `MultiDexApplication` |

---

## 빌드 도구

| 항목 | 버전 | 비고 |
|------|------|------|
| Gradle | 4.4 | |
| Android Gradle Plugin | 3.1.3 | |
| 저장소 | `google()`, `jcenter()` | jcenter 폐쇄됨 |
| JVM 메모리 | `-Xmx1536m` | `gradle.properties` |

---

## 의존성 라이브러리

### UI

| 라이브러리 | 버전 | 용도 |
|-----------|------|------|
| `com.android.support:appcompat-v7` | 27.1.1 | Activity, 기본 UI |
| `com.android.support:design` | 27.1.1 | BottomNavigationView |
| `com.android.support.constraint:constraint-layout` | 1.1.0 | 레이아웃 |
| `com.android.support:multidex` | `+` | 64K 메서드 제한 해결 |

### Google Play Services

| 라이브러리 | 버전 | 용도 |
|-----------|------|------|
| `com.google.android.gms:play-services-maps` | 15.0.1 | Google Maps, 마커 |
| `com.google.android.gms:play-services-location` | 15.0.1 | Fused Location, GPS |

### 테스트

| 라이브러리 | 버전 |
|-----------|------|
| `junit:junit` | 4.12 |
| `com.android.support.test:runner` | 1.0.2 |
| `com.android.support.test.espresso:espresso-core` | 3.0.2 |

> **참고:** AndroidX 미전환 상태. Support Library 기반 (deprecated).

---

## 데이터 저장

| 항목 | 기술 |
|------|------|
| DB 엔진 | SQLite |
| 접근 방식 | `SQLiteOpenHelper` + `rawQuery` |
| ORM | 없음 |
| DB 파일 | `main.db` |
| 실행 시 경로 | `/storage/emulated/0/gnumap/main.db` (외부 저장소) |
| 번들 경로 | `app/src/main/res/db/main.db` |
| 마이그레이션 | 미구현 (`onCreate` / `onUpgrade` 비어 있음) |

### 테이블

| 테이블 | 설명 |
|--------|------|
| `building` | 건물 정보 (좌표, wifi, college 등) |
| `department` | 학과/호실 정보 |
| `innermap` | 내부 지도 (층별) |
| `cp949` | 레거시 CSV 데이터 |

---

## 하드웨어 / 센서 API

| API | 용도 | 사용 클래스 |
|-----|------|------------|
| `Camera` | AR 카메라 프리뷰 | `CameraSurfaceView` |
| `SensorManager` (가속도계, 자기장) | 방향/기울기 측정 | `MainActivity` |
| `LocationManager` | GPS 위치 수신 | `MainActivity` |
| `FusedLocationProvider` | 통합 위치 서비스 | `BuildingLocation` |
| OpenGL ES 2.0 | 지도 렌더링 | Google Maps |

---

## 아키텍처

| 항목 | 현재 상태 |
|------|----------|
| 패턴 | 없음 (Activity 중심) |
| DI | 없음 |
| 비동기 처리 | 없음 (메인 스레드 직접 처리) |
| 네트워킹 라이브러리 | 없음 |
| 화면 전환 | Intent 기반 Activity 전환 |

### Activity 구성 (9개)

| Activity | 역할 |
|----------|------|
| `MainActivity` | AR 메인 (카메라 + 센서 + GPS) |
| `MapsActivity` | Google Maps 마커 지도 |
| `BuildingLocation` | 현재 위치 기반 지도 |
| `Search` | 건물 검색 |
| `SearchData` | 건물/학과 상세 |
| `InternalMap` ~ `InternalMap4` | 내부 지도 (4개) |

---

## 외부 연동

| 대상 | 연동 방식 |
|------|----------|
| Google Maps API | Manifest `meta-data` API Key |
| Unity AR 앱 | `com.gnu.ARmap` 패키지 Intent 실행 |
| 외부 이미지 | DB `IMG_PATH` (Flickr, gnu.ac.kr URL) |

---

## 권한

| 권한 | 용도 |
|------|------|
| `INTERNET` | 지도, 외부 이미지 |
| `ACCESS_NETWORK_STATE` | 네트워크 상태 |
| `ACCESS_FINE_LOCATION` | GPS 정밀 위치 |
| `ACCESS_COARSE_LOCATION` | GPS 대략 위치 |
| `CAMERA` | AR 카메라 |
| `READ_EXTERNAL_STORAGE` | DB 파일 읽기 |
| `WRITE_EXTERNAL_STORAGE` | DB 파일 쓰기 |
| `ACCESS_WIFI_STATE` | WiFi 상태 |
| `CHANGE_WIFI_STATE` | WiFi 변경 |
| `LOCATION_HARDWARE` | 위치 하드웨어 |

---

## 리팩토링 목표 스택 (권장)

| 영역 | 현재 | 권장 |
|------|------|------|
| 언어 | Java | Java 또는 Kotlin |
| UI 라이브러리 | Support Library 27 | AndroidX |
| 빌드 | AGP 3.1.3 / Gradle 4.4 | AGP 8.x / Gradle 8.x |
| SDK | compileSdk 27 | compileSdk 34+ |
| DB | SQLiteOpenHelper + raw SQL | Room |
| 아키텍처 | Activity 직접 접근 | MVVM + Repository |
| DB 저장 위치 | 외부 저장소 | 앱 내부 저장소 + assets |
| API Key | Manifest 하드코딩 | `local.properties` / secrets |
| 비동기 | 없음 | Coroutines / RxJava |
| DI | 없음 | Hilt (선택) |

---

## 한 줄 요약

**2018년형 Java + Support Library + SQLite + Google Maps** 기반 Android 네이티브 앱.
