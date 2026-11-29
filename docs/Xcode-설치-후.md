# Xcode 설치 후 체크리스트

> ⚠ 구버전 문서(2026-11-30 표시). 현재 실행 절차는 [development/LOCAL-SETUP.md](./development/LOCAL-SETUP.md) 를 따른다(AI 주소는 `AI_BASE_URL` 이 아니라 `API_BASE_URL` 하나).

Xcode App Store 설치가 끝난 뒤, **아이폰/시뮬레이터 실행** 전에 아래만 순서대로 하면 됩니다.  
(그 전까지는 Backend·AI·`local-smoke.sh`로 API 검증 가능)

## 0. 포트 구분 (중요)

| 포트 | 용도 |
|------|------|
| **8081** | Metro (JS 번들러) — `npm start` |
| **8080** 또는 **8082** | Spring Backend API |
| **8003** | AI 서비스 |

예전 Backend `:8081` 은 Metro와 겹칩니다. **앱 실행 시 Backend는 8082** 를 권장합니다.

## 1. Xcode 도구 경로

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
sudo xcodebuild -license accept
xcodebuild -version
```

## 2. CocoaPods (한 번)

```bash
cd ~/Desktop/Work/gnu-space/mobile/ios
pod install
```

## 3. Signing (실기기 필수 — 지금 막힌 원인)

에러: `Signing for "GNUSmartCampus" requires a development team`

1. 워크스페이스 열기:
   ```bash
   open ~/Desktop/Work/gnu-space/mobile/ios/GNUSmartCampus.xcworkspace
   ```
2. 왼쪽 프로젝트 **GNUSmartCampus** 선택
3. 타깃 **GNUSmartCampus** → **Signing & Capabilities**
4. **Automatically manage signing** 체크
5. **Team** → Apple ID **Personal Team** (또는 개발자 팀) 선택
6. Bundle ID 충돌 시 변경  
   예: `com.gnuspace.app`

Apple ID가 없으면: **Xcode → Settings → Accounts → + → Apple ID**

## 4. 환경 변수 (실기기 = Mac IP)

```bash
ipconfig getifaddr en0
```

`mobile/.env` 예시 (아이폰):

```env
API_BASE_URL=http://192.168.x.x:8082
AI_BASE_URL=http://192.168.x.x:8003
GOOGLE_MAPS_API_KEY=
```

## 5. 서버 기동

```bash
# Backend (Metro 8081과 분리)
cd ~/Desktop/Work/gnu-space
./gradlew :backend:bootRun --args='--server.port=8082'

# AI (실기기는 0.0.0.0)
cd ~/Desktop/Work/gnu-space/ai-service
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8003
```

## 6. 앱 실행 (반드시 mobile 폴더)

```bash
# Metro
cd ~/Desktop/Work/gnu-space/mobile
npm start

# 다른 터미널 — 아이폰
cd ~/Desktop/Work/gnu-space/mobile
npm run ios
```

**하지 마세요:** 리포 **루트**에서 `npx react-native run-ios`  
→ 잘못된 RN 버전을 받습니다. 항상 `cd mobile` 후 `npm run ios`.

## 문제 나면

| 증상 | 조치 |
|------|------|
| `requires a development team` | §3 Signing |
| 루트에서 npx 버전 꼬임 | `cd mobile && npm run ios` |
| 폰 API 타임아웃 | `.env`를 Mac IP, 서버 `0.0.0.0` |
| Metro·Backend 둘 다 8081 | Backend → 8082 |
