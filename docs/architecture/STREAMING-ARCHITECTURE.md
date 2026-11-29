# 스트리밍 아키텍처 (RAG 답변 SSE)

> 작성: 2026-11-29 (Phase 9) · 표기: **[확인]** 실제 실행으로 검증 · **[미확인]** 검증 못 함

## 구성

```
RN 앱 ──XHR(POST, SSE)──▶ nginx ──▶ NestJS ──fetch(stream)──▶ FastAPI ──▶ OpenAI(stream)
        /api/v1/ai/search/rag/stream
```

| 계층 | 책임 |
|---|---|
| FastAPI `POST /search/rag/stream` | 검색(RAG) 후 `sources` → `token`* → `done` (생성 중 실패는 `error`) 이벤트 생성. 검색 단계 실패는 스트림 시작 전에 HTTP 오류 |
| NestJS `POST /api/v1/ai/search/rag/stream` | 업스트림 SSE를 바이트 그대로 중계. 시작 전 오류는 JSON(400/502/503/504), 도중 단절은 `error` 이벤트. **모바일 연결이 끊기면 업스트림 요청도 abort**(OpenAI 토큰 낭비 방지). 전체 상한 `AI_STREAM_TIMEOUT_MS`(기본 120s) |
| nginx | 이 경로만 `proxy_buffering off`·`gzip off`, 속도 제한 30r/m(burst 5), `proxy_read_timeout 130s` |
| RN `src/api/ragStream.ts` | XHR 증분 수신 + `src/api/sse/parseSse.ts` 파서. abort 지원, 재연결 없음 |

이벤트 형식(한 줄 JSON, 전송은 ASCII 한정):

```
event: sources   data: {"sources":["..."]}
event: token     data: {"text":"..."}
event: done      data: {}
event: error     data: {"message":"..."}
```

## 결정과 근거

1. **React Native 0.86 에서는 fetch 스트리밍을 쓰지 않는다.** RN 의 fetch 는 whatwg-fetch(XHR 기반)라 `response.body`(ReadableStream)가 없다. `node_modules/react-native/Libraries/Network` 에 `ReadableStream`·`textStreaming` 이 없음을 소스로 확인했다 **[확인]**. 반면 XHR 은 `onprogress` 를 지정하면 증분 수신(`incrementalUpdates`)을 켠다. 그래서 추가 의존성 없이 XHR 로 구현했다. (CLAUDE.md §2 의 "Fetch 기반"은 *검증 후 사용*이라는 조건이 붙어 있었고, 검증 결과 fetch 는 이 런타임에서 불가하다. `ky`·`react-native-sse` 는 도입하지 않았다.)
2. **전송을 ASCII 로 한정한다.** FastAPI 가 JSON 을 `\uXXXX` 로 이스케이프해 보낸다. RN 의 증분 수신은 청크마다 UTF-8 을 디코딩하므로, 청크 경계가 한글(3바이트) 중간에 걸리면 글자가 깨질 수 있다. ASCII 만 보내면 원천적으로 발생하지 않는다.
3. **자동 재연결·재시도를 하지 않는다.** OpenAI 비용이 드는 비멱등 요청이다. 끊기면 사용자가 다시 질문한다. SSE `id`/`Last-Event-ID` 재개도 지원하지 않는다.
4. **인증은 기존과 같다(`@Public()`).** 모바일 로그인 UI 가 생기면 함께 재검토한다.

## 검증 결과

| 항목 | 결과 |
|---|---|
| SSE 파서 단위 테스트(청크 경계·CRLF·다중 data·주석) | 7건 통과 **[확인]** |
| 스트림 클라이언트 단위 테스트(순서·중복 방지·오류·abort·timeout) | 7건 통과 **[확인]** |
| NestJS e2e: 순차 도착, 검증 400, 클라이언트 종료 → 업스트림 종료 | 3건 통과 **[확인]** |
| nginx 경유 실측: 이벤트가 0.02~0.40s 에 걸쳐 순차 도착(버퍼링 없음) | **[확인]** |
| **iOS 시뮬레이터(RN 0.86) 런타임**: sources → token 7건(약 55ms 간격) → done, 한글 정상 | **[확인]** |
| Android 에뮬레이터/실기기 | **[미확인]** |
| iOS 실기기, 앱 background/foreground 중 스트림 | **[미확인]** (background 진입 시 OS 가 연결을 끊을 수 있다. 끊기면 `done` 이 없으므로 오류로 처리된다) |
| 실제 OpenAI 스트리밍(`stream=True`) | **[미확인]** — 키가 없어 개발 모드 문구 스트림으로만 검증 |

## 테스트 실행

- 모바일 로직: `cd mobile && npm run test:logic`. `npm test`(jest.config.js)는 `@react-native/jest-preset` 이 설치되어 있지 않아 실행되지 않는다(기존부터의 공백, 의존성 설치는 별도 승인 사항).
- 백엔드: `cd backend-nestjs && npx jest && npx jest --config test/jest-e2e.json test/ai.e2e-spec.ts`
