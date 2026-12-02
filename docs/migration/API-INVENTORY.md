# GNU-SPACE API 인벤토리

> 작성: 2026-11-24 · 적용 Skill: `api-contract-verification`
> 근거: 기존 Spring Boot 소스 + **실제 HTTP 응답 캡처 22건** (`baseline/spring/`) + 모바일 Axios Client 소스
> 표기: **[확인]** 실제 요청·응답으로 검증 · **[소스]** 코드로 확인(미실행) · **[미확인]**

이 문서는 전환 시 보존해야 할 계약의 정본이다. `docs/openapi.yaml`은 대조 검증 전 정본으로 취급하지 않는다.

관련: [INITIAL-AUDIT.md](./INITIAL-AUDIT.md) · [MIGRATION-PLAN.md](./MIGRATION-PLAN.md)

---

## 1. 베이스라인 캡처 정보

| 항목 | 값 |
|---|---|
| 캡처 일시 | 2026-11-23 |
| 대상 | Spring Boot 3.5 / `http://127.0.0.1:8080` |
| DB 상태 | campus 1 / building 58 / alias 77 / department 12 / floor_map 3 |
| 증거 위치 | `docs/migration/baseline/spring/*.json` + `_status.txt` |
| 엔드포인트 수 | **22건** |
| 재수집 | `baseline/capture.sh <BASE_URL> <OUT_DIR>` |
| **비교 도구** | `baseline/compare.py <구_디렉터리> <신_디렉터리>` — 구조적 JSON 비교 (2026-11-26 작성·검증) |

NestJS 전환 후 동일 스크립트로 캡처해 `compare.py` 로 **구조적 JSON 비교**를 수행한다. 육안 비교로 `compatible` 판정하지 않는다.

```bash
cd docs/migration/baseline
./capture.sh http://127.0.0.1:8082 ./nestjs
python3 compare.py spring nestjs          # 종료코드 0 = 전건 compatible
```

**비교기 검증 결과 (2026-11-26) [확인]**

| 테스트 | 결과 |
|---|---|
| 자기 비교 (Spring ↔ Spring 재캡처) | **22/22 compatible**, 종료코드 0 |
| 동적 필드 마스킹 | `accessToken` 이 실제로 다른데(`iat` 193,197초 차이) `login_ok` compatible → 마스킹 작동 확인 |
| 음성 테스트 — 의도적 회귀 6종 주입 | **6/6 검출**, 종료코드 1 |

검출한 회귀 6종: `id` number→string(타입) · 검색 정렬 순서 교체(인덱스 단위 비교) · `distanceMeters` 를 spheroid 값으로(상대오차 1.794e-03 > 허용 2e-06) · `null`→`""`(타입) · 오류 본문 `error` 키 누락 · 상태코드 401→400.

> **허용오차 설계:** 상대 `2e-06`. `distanceMeters` 의 정당한 차이(sphere vs 기존 Haversine, 약 1.4e-06)는 통과시키고, spheroid 오사용(1.79e-03)은 잡아내는 폭이다.

---

## 2. 전체 엔드포인트 — 상태 요약

| # | Method / Path | Owner | 전환 대상 | 현재 NestJS |
|---|---|---|---|---|
| 1 | `GET /api/v1/buildings` | Spring | → NestJS | 미구현 |
| 2 | `GET /api/v1/buildings/search?q=` | Spring | → NestJS | Repository만 |
| 3 | `GET /api/v1/buildings/nearby?lat=&lon=&radius=` | Spring | → NestJS | Repository만 |
| 4 | `GET /api/v1/buildings/{id}` | Spring | → NestJS | Repository만 |
| 5 | `GET /api/v1/buildings/{id}/floors` | Spring | → NestJS | Repository만 |
| 6 | `POST /api/v1/auth/login` | Spring | → NestJS | Controller/Service 작성됨 |
| 7 | `GET /actuator/health` | Spring | → NestJS **(경로 유지 필수)** | 미구현 |
| 8 | `GET /swagger-ui/`, `/api-docs` | Spring (springdoc) | → NestJS **(경로 유지 필수)** | 미구현 |
| 9 | `GET /health` | FastAPI | **유지** | 해당 없음 |
| 10 | `POST /search/rag` | FastAPI | **유지** | 해당 없음 |
| 11 | `POST /vision/building` | FastAPI | **유지** | 해당 없음 |
| 12 | `POST /embeddings/sync` | FastAPI | **유지** | 해당 없음 |

> #7·#8은 nginx 2종, compose healthcheck, `deploy.yml` 스모크가 모두 의존한다. 경로를 바꾸면 배포가 깨진다. **[확인]**

---

## 3. 엔드포인트별 상세 계약

### 3.1 `GET /api/v1/buildings` — 건물 목록

| 항목 | 내용 |
|---|---|
| Input | 없음 |
| Status | `200` **[확인]** |
| Output | `BuildingSummaryResponse[]` — 58건 **[확인]** |
| 정렬 | **id 오름차순** (59, 60, 61, 62, 63, 64, 65, 66, …) **[확인]** |
| 페이지네이션 | **없음** (전체 반환) |
| Auth | 공개 (`permitAll`) |
| Consumer | `MapScreen` (`useBuildings`), `SearchScreen` (`useBuildings`) **[소스]** |

```json
{"id":59,"legacyBuildNum":1,"name":"대학본부","latitude":35.153824,"longitude":128.101669,
 "college":"본부","wifi":false,"imageUrl":"https://c1.staticflickr.com/..."}
```

| 필드 | 타입 | nullable | 근거 |
|---|---|---|---|
| `id` | number | N | `Long` → JSON number. **pg 드라이버는 int8을 문자열로 반환하므로 NestJS에서 숫자 변환 필요** |
| `legacyBuildNum` | number | N | `INTEGER NOT NULL` |
| `name` | string | N | `VARCHAR(100) NOT NULL` |
| `latitude` | number | N | `ST_Y(location)` — geography는 (lon, lat) 저장 |
| `longitude` | number | N | `ST_X(location)` |
| `college` | string | **Y** | `VARCHAR(50)` nullable |
| `wifi` | boolean | N | `BOOLEAN NOT NULL DEFAULT FALSE` |
| `imageUrl` | string | **Y** | `TEXT` nullable |

> **전환 주의:** 기존 `JpaRepository.findAll()`에는 `ORDER BY`가 없다. 관측된 id 순서는 Postgres 물리적 순서에 의존한 **우연한 결과**다. NestJS에서는 `ORDER BY id`를 명시해 동일 출력을 결정적으로 보장한다 — 관측 출력은 동일하나 보장 수준이 올라가는 의도적 개선이다.

---

### 3.2 `GET /api/v1/buildings/search?q=` — 이름·별칭 검색

| 항목 | 내용 |
|---|---|
| Input | `q` (query, **required**) |
| Status | `200` / **`q` 누락 시 `500`** **[확인]** |
| Output | `BuildingSummaryResponse[]` (3.1과 동일 구조) |
| Auth | 공개 |
| Consumer | `SearchScreen` (`useBuildingSearch`, `enabled: query.length > 0`) **[소스]** |

**기존 SQL (QueryDSL → 실측 재현 완료):**

```sql
SELECT DISTINCT b.* FROM building b
LEFT JOIN building_alias a ON a.building_id = b.id
WHERE lower(b.name) LIKE $1 OR lower(a.alias_name) LIKE $1
ORDER BY b.name ASC
```
`$1 = '%' || lower(trim(q)) || '%'`

**분기 동작 — 반드시 보존 [확인]**

| `q` | 동작 | 정렬 | 결과 |
|---|---|---|---|
| 누락 | 예외 → **500** | — | `{"status":500,"error":"Internal Server Error","message":"Required request parameter 'q' ... is not present"}` |
| `""` (빈 문자열) | `findAll()` 로 폴백 | **id ASC** | 58건, `[59,60,61,62,63,...]` |
| 공백만 | `findAll()` 로 폴백 | id ASC | 58건 |
| `"30"` | 별칭 검색 | **name ASC** | `[91,92,71,89,90]` |
| `"도서관"` | 이름 검색 | name ASC | 도서관, 박물관 … |

> **정렬 핵심:** `name ASC`의 실제 순서는 DB 콜레이션 `en_US.UTF-8`에 종속된다. `q=30` 결과가 `교육문화센터(91) → 예술관(92) → 컴퓨터과학관(71) → 교육1호관(89) → 교육2호관(90)`인 것은 한글 정렬이 직관과 다르기 때문이다. **동일 DB에서 동일 `ORDER BY b.name ASC`를 쓰면 자동으로 일치한다** — 애플리케이션에서 정렬하면 깨진다. 동일 SQL 재현으로 5건 순서 완전 일치를 확인했다. **[확인]**

> **별칭 검색 근거:** `30` 매칭은 `building_alias`의 `30동`(컴퓨터과학관), `301동`~`304동`(교육1·2호관, 교육문화센터, 예술관) 때문이다. 동번호 검색이 별칭 테이블로 동작함을 확인했다. **[확인]**

---

### 3.3 `GET /api/v1/buildings/nearby` — 주변 건물 (PostGIS)

| 항목 | 내용 |
|---|---|
| Input | `lat` (required, double), `lon` (required, double), `radius` (optional, **default 200**, 단위 **meter**) |
| Status | `200` / `lat` 누락 `500` / `lat=abc` `500` **[확인]** |
| radius 상한 | **없음** **[확인]** — 기존에도 미설정 |
| Output | `NearbyBuildingResponse[]` |
| Auth | 공개 |
| Consumer | `ARScreen` (`useNearbyBuildings(lat, lon, 300)`) **[소스]** |

```json
{"id":71,"name":"컴퓨터과학관","latitude":35.154488,"longitude":128.098495,
 "college":"자연과학대학","distanceMeters":1.4096422737449747}
```

필드는 `id, name, latitude, longitude, college, distanceMeters` — **`legacyBuildNum`·`wifi`·`imageUrl` 없음.** 3.1과 다른 DTO다.

**기존 구현 (2단계 혼합):**

```sql
-- 1단계: PostGIS 필터 + 정렬 (nativeQuery)
SELECT b.* FROM building b
WHERE ST_DWithin(b.location, ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography, :radiusMeters)
ORDER BY ST_Distance(b.location, ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography)
```
```java
// 2단계: 거리값만 Java Haversine (R = 6371000.0) 으로 재계산
```

> **목표 규칙 충돌:** `CLAUDE.md` §7은 "앱에서 좌표를 전부 가져와 거리 계산하지 않는다"고 규정한다. 기존은 필터·정렬은 PostGIS, **거리값만** 앱에서 계산한다. 전환 시 거리값도 SQL로 옮겨야 하는데, 그러면 숫자가 달라질 위험이 있다.

**실측 비교 — 호환 경로 확인 [확인]**

| 건물 | Spring Haversine (R=6371000) | `ST_Distance(..., false)` sphere | `ST_Distance(...)` spheroid(기본) |
|---|---|---|---|
| 71 컴퓨터과학관 | 1.4096422737449747 | **1.40964421** | 1.40711392 |
| 70 국제어학원 | 57.08122504657454 | **57.08130364** | 57.05225915 |
| 95 과학3호관 | 60.06938326733659 | **60.06946597** | 59.93672374 |
| 91 교육문화센터 | 82.13577664937014 | **82.13588973** | 82.2211262 |

- **sphere 모드(`false`)가 기존값과 소수점 7자리까지 일치**한다. 차이는 상대오차 약 `1.4e-6`(PostGIS 평균반경 6371008.8m vs 기존 6371000m)으로, 캠퍼스 규모 300m에서 **0.0004m 미만**이다.
- 기본 spheroid 모드는 최대 0.0025m 차이로 상대적으로 멀다.
- **결론:** 거리값은 `ST_Distance(location, point, false)`, **정렬은 기존 SQL과 동일하게 기본 spheroid `ST_Distance`** 를 사용하면 순서와 값 모두 재현된다.

**검증 필요 (postgis-query Skill 매트릭스) — [미확인]**

radius 0·경계값·결과 없는 좌표·위경도 경계·NULL 좌표·잘못된 radius·동일 거리 정렬 안정성, `EXPLAIN`으로 GIST 인덱스 사용 여부.
(`location`은 `NOT NULL`이므로 NULL 좌표 케이스는 스키마상 발생 불가 **[확인]**)

---

### 3.4 `GET /api/v1/buildings/{id}` — 건물 상세

| 항목 | 내용 |
|---|---|
| Input | `id` (path, Long) |
| Status | `200` / 없는 id `404` / `id=abc` `500` **[확인]** |
| Output | `BuildingDetailResponse` = Summary + `description` + `departments[]` |
| Auth | 공개 |
| Consumer | `BuildingDetailScreen`, `FloorMapScreen` (`useBuilding`) **[소스]** |

```json
{"id":71,"legacyBuildNum":30,"name":"컴퓨터과학관","latitude":35.154488,"longitude":128.098495,
 "college":"자연과학대학","wifi":false,"imageUrl":"https://...","description":null,
 "departments":[{"id":17,"deptName":"컴퓨터과학과","roomNumber":408,"description":"...","webPage":null},
                {"id":19,"deptName":"컴퓨터비전연구실","roomNumber":415,"description":"...","webPage":null}]}
```

| `departments[]` 필드 | 타입 | nullable |
|---|---|---|
| `id` | number | N |
| `deptName` | string | N |
| `roomNumber` | number | **Y** |
| `description` | string | **Y** |
| `webPage` | string | **Y** |

- 학과 정렬: **id ASC** (`[17, 19]`) **[확인]**. 기존 JPQL `LEFT JOIN FETCH`에 `ORDER BY`가 없어 우연한 순서이므로 NestJS에서 명시한다.
- 학과 없는 건물은 `"departments": []` **[소스]**
- **404 본문:** `{"status":404,"error":"Not Found","message":"Building not found"}` **[확인]**

---

### 3.5 `GET /api/v1/buildings/{id}/floors` — 층별 지도

| 항목 | 내용 |
|---|---|
| Input | `id` (path, Long) |
| Status | `200` / 없는 건물 `404` **[확인]** |
| Output | `FloorMapResponse[]` — `id, floor, mapPath` |
| 정렬 | **floor ASC** **[확인]** |
| 빈 결과 | 건물은 있고 층 데이터 없으면 **`200` + `[]`** (id 60 확인) **[확인]** |
| Auth | 공개 |
| Consumer | `FloorMapScreen` (`useFloorMaps`) **[소스]** |

```json
[{"id":4,"floor":3,"mapPath":"TODO"},{"id":5,"floor":4,"mapPath":"TODO"}]
```

> **데이터 품질:** `floor_map` 전체 3행뿐이고 `map_path`가 모두 문자열 `"TODO"`다(건물 59: 1층 / 건물 71: 3·4층). 레거시 `InternalMap` 1~4층 하드코딩과 불일치한다. **계약 전환과는 별개의 데이터 과제**다. **[확인]**

---

### 3.6 `POST /api/v1/auth/login` — JWT 로그인

| 항목 | 내용 |
|---|---|
| Input | `{"username": string, "password": string}` (`AuthRequest` record) |
| Status | `200` / 실패 `401` **[확인]** |
| Output | `{"accessToken": "<JWT>", "tokenType": "Bearer"}` **[확인]** |
| 실패 본문 | `{"status":401,"error":"Unauthorized","message":"인증 실패"}` **[확인]** |
| Auth | 공개 |
| Consumer | **없음.** `login()`이 `mobile/src/api/buildings.ts`에 정의돼 있으나 **호출하는 화면이 0건** **[확인]** |

**인증 로직 [소스]**

```text
mobilePasswordHash 가 공백  → username=="mobile" && password=="mobile123" (개발용 하드코딩)
mobilePasswordHash 설정됨   → username==mobileUsername && BCrypt.matches(password, hash)
불일치 → 401 "인증 실패"
```

**운영 정책 — 2026-11-28 확정, NestJS 에만 적용 [확인]**

| 환경 | `AUTH_MOBILE_PASSWORD_HASH` | 동작 |
|---|---|---|
| `NODE_ENV=production` | **필수** | 없거나 공백이면 **부팅 실패**. 유효 BCrypt 해시가 있으면 개발용 `mobile123` 은 **401**, 설정한 비밀번호는 200 |
| 그 외(개발·테스트) | 선택 | 비어 있으면 개발용 `mobile`/`mobile123` 허용(기존 Spring 동작 유지) |
| 모든 환경 | 값이 있으면 | BCrypt 형식(`$2a/$2b/$2y$..`, 60자)이 아니면 **부팅 실패** |

형식 검사를 둔 이유: docker compose 는 `.env` 값의 `$` 를 변수 치환으로 해석해 해시를 조용히 훼손한다(`$2b$10$...` → 앞부분 소실). 훼손된 해시는 로그인 실패로만 나타나 원인을 찾기 어렵다. `.env` 에서는 값을 **작은따옴표**로 감싼다: `AUTH_MOBILE_PASSWORD_HASH='$2b$10$...'`. CI(`deploy.yml`)는 이를 자동으로 따옴표 처리하고 `DEPLOY_MOBILE_PASSWORD_HASH` 시크릿이 비면 배포 전에 실패시킨다. 기존 Spring 은 이 정책이 없다(해시가 비면 개발 계정이 운영에서도 통한다).

해시 생성(값은 터미널에만 남기고 공유하지 않는다):

```bash
cd backend-nestjs && node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" '<비밀번호>'
```

**JWT 사양 [확인]**

| 항목 | 값 |
|---|---|
| 알고리즘 | HS256 (헤더 `eyJhbGciOiJIUzI1NiJ9` = `{"alg":"HS256"}` — `typ` 없음) |
| Claims | `sub` = username, `iat`, `exp` |
| 만료 | 86400000 ms = **24시간** |
| Secret | `JWT_SECRET` 환경변수 (기본값은 플레이스홀더) |
| Refresh Token | **없음** — 추측해 추가하지 않는다 |
| 권한/Role | **없음** |

**엣지 케이스 [확인]**

| 요청 | 결과 |
|---|---|
| `{"username":"mobile","password":"mobile123"}` | `200` |
| `{"username":"mobile","password":"wrong"}` | `401` |
| `{}` (빈 본문) | **`401`** — 400이 아님 |

> `{}` → 401 보존을 위해 NestJS DTO의 `username`/`password`를 `@IsOptional()`로 두어 검증을 통과시키고 자격증명 비교에서 401이 나게 해야 한다.

---

### 3.7 인증이 필요한 라우트 — 실제로 없음

`SecurityConfig`는 `anyRequest().authenticated()`지만 모든 실제 엔드포인트가 `permitAll`이다. 정의되지 않은 경로(`/api/v1/secret`)는 Spring Security가 라우팅 전에 가로채 **`403` + 빈 본문**을 준다. **[확인]**

NestJS는 존재하지 않는 라우트에 `404`를 준다(Guard는 라우트 단위 실행). **실제 클라이언트 영향 없음**이므로 허용 가능한 차이로 기록한다.

---

### 3.8 FastAPI 엔드포인트 — 유지

| Method / Path | Request | Response | 폴백(키 없을 때) |
|---|---|---|---|
| `GET /health` | — | `{"status":"UP","openai_configured":bool}` | — |
| `POST /search/rag` | `{"question": str(min 1)}` | `{"answer": str, "sources": str[]}` | `"[개발 모드] 질문: ... 참고 문서 N건"` |
| `POST /vision/building` | `{"image_base64": str}` | `{"building_hint": str}` | `"개발 모드: OpenAI API 키를..."` |
| `POST /embeddings/sync` **(내부 전용)** | `{"campus_id": int=1, "title": str, "content": str, "source_type": str="manual"}` + 헤더 `X-Internal-Api-Key` | `{"status":"ok","title": str}` | 임베딩 `[0.0]*1536` 삽입 |

**[소스]** 모두 `ai-service/app/{main,schemas,ai_client}.py` 기준. 실제 OpenAI 호출 결과는 **[미확인]**(키 미설정).

| 항목 | 상태 |
|---|---|
| Timeout | **없음** |
| Retry | **없음** |
| 인증 | `/embeddings/sync` 만 내부 키 필요 (2026-11-26 추가). 나머지 3종은 없음 |
| CORS | `allow_origins=["*"]`, 모든 method/header |
| DB pool 미연결 시 | `503 "DB 연결 없음"` (rag, embeddings/sync) |

### `POST /embeddings/sync` 내부 인증 — 2026-11-26 추가 **[확인]**

결정 ①C(무인증 쓰기 경로 선조치) 이행. 소비자가 **0건**임을 전수 검색으로 확인한 뒤 적용했다(`scripts/seed-rag/seed.py` 는 이 엔드포인트가 아니라 asyncpg 로 DB 에 직접 쓴다).

| 조건 | 응답 |
|---|---|
| `INTERNAL_API_KEY` 미설정 | **503** `"INTERNAL_API_KEY 미설정 — 이 엔드포인트는 비활성 상태입니다"` (fail-closed) |
| 헤더 없음 | **401** `"내부 인증 실패"` |
| 키 불일치 | **401** `"내부 인증 실패"` |
| 키 일치 | **200** `{"status":"ok","title": str}` — **기존 응답 스키마 그대로** |

- 키 비교는 `secrets.compare_digest` (타이밍 공격 방지)
- 설정 누락이 곧 무인증 공개가 되지 않도록 **fail-closed** 기본값
- nginx 2종에 `location = /ai/embeddings/sync { return 403; }` 로 외부 경로 차단 (앱 인증과 2중 방어). **단 nginx 문법 검증은 미실행** — 로컬에 nginx·Docker 없음
- `/health`, `/search/rag`, `/vision/building` 는 **무변경** — 실제 응답으로 폴백 동작까지 무회귀 확인

**Consumer [확인]**

| 함수 | 호출처 |
|---|---|
| `searchRag` | `AISearchScreen` ← `useRagSearch` → **FastAPI 직접 호출** |
| `visionBuilding` | **호출처 0건** (미사용) |

> **위험:** `POST /embeddings/sync`는 인증이 없고 `/ai/` 경로가 nginx로 외부 공개된다. 누구나 문서를 삽입하고 OpenAI 비용을 유발할 수 있다. 키 부재 시 더미 벡터 `[0.0]*1536`이 그대로 저장되어 유사도 검색을 오염시킨다.

---

## 4. 오류 응답 형식 — 전체 공통

```json
{"status": <int>, "error": "<HTTP reason phrase>", "message": "<string>"}
```

JSON 키 순서는 `Map.of()` 사용으로 **고정되지 않는다**(실제 캡처에서 `status, message, error` 순으로 나옴). 키 순서는 계약 요소가 아니다. **[확인]**

| 상황 | Status | `error` | 비고 |
|---|---|---|---|
| 없는 건물 | 404 | `Not Found` | |
| 로그인 실패 | 401 | `Unauthorized` | |
| `q` 누락 | **500** | `Internal Server Error` | 기존 결함 |
| `lat` 누락 / 타입 오류 | **500** | `Internal Server Error` | 기존 결함 |
| `{id}` 타입 오류 | **500** | `Internal Server Error` | 기존 결함 |
| 미정의 경로 | 403 | — (빈 본문) | Security 기본 동작 |

### 결함 처리 결정 — 승인 필요

입력 검증 오류 4종이 `500`을 반환하는 것은 **의도된 계약이 아니라 결함**이다(`ApiExceptionHandler`의 포괄 `Exception` 핸들러가 Spring 검증 예외를 삼킴).

| 선택지 | 내용 | 영향 |
|---|---|---|
| **A. 400으로 수정 (권장)** | NestJS `ValidationPipe`/`ParseIntPipe` 자연 동작 | 모바일 영향 **없음** — 앱은 항상 파라미터를 보냄(`enabled` 가드로 호출 자체를 막음). HTTP 의미 정상화 |
| B. 500 그대로 재현 | 결함을 의도적으로 모사 | 호환성 100%지만 잘못된 동작을 고착 |

`api-contract-verification` Skill은 "기존 계약이 의도적이었는지 결함이었는지 먼저 판단하고 문서화한 뒤 승인을 받으라"고 규정한다. **A안을 제안하며, 사용자 승인 전에는 확정하지 않는다.**

---

## 5. 전환 검증 체크리스트

각 항목은 `compatible` / `approved-deviation` / `incompatible` / `not-tested` / `blocked` 로만 판정한다. HTTP 200이라는 이유로 `compatible` 처리하지 않는다.

**2026-11-26 Phase 5 완료 시점 결과** — `compare.py spring nestjs` **종료코드 0**

| 판정 | 건수 |
|---|---:|
| compatible | **17** |
| approved-deviation | **5** (전부 `deviations.json` 에 사유·승인일과 함께 선언) |
| incompatible | **0** |
| not-tested / blocked | 0 |

| # | 검증 항목 | 현재 |
|---|---|---|
| 1 | `/buildings` 58건, id ASC, 8필드 타입·null 일치 | **compatible** |
| 2 | `/search?q=30` → `[91,92,71,89,90]` 순서 완전 일치 | **compatible** |
| 3 | `/search?q=도서관` 한글 쿼리 | **compatible** |
| 4 | `/search?q=` (빈값) → 58건 **id ASC** 폴백 | **compatible** |
| 5 | `/nearby` 결과 id 집합 + 순서 + `distanceMeters` 값 | **compatible** |
| 6 | `/nearby` radius 기본값 200 적용 | **compatible** |
| 7 | `/buildings/71` departments 2건 id ASC | **compatible** |
| 8 | `/buildings/999999` → 404 + 본문 3키 | **compatible** |
| 9 | `/buildings/60/floors` → 200 + `[]` | **compatible** |
| 10 | `/buildings/71/floors` → floor ASC | **compatible** |
| 11 | `/buildings/999999/floors` → 404 | **compatible** |
| 12 | `login` 정상 → `accessToken`+`tokenType` | **compatible** |
| 13 | `login` 오류 → 401 + `"인증 실패"` | **compatible** |
| 14 | `login` 빈 본문 → **401** (400 아님) | **compatible** |
| 15 | JWT 디코드: `sub`, `exp-iat == 86400` | **compatible** |
| 16 | `/actuator/health` → `{"status":"UP"}` | **compatible** |
| 17 | `/swagger-ui/`, `/api-docs` 응답 | not-tested (Swagger 는 계약 비교 대상 아님 — 수동 200 확인) |
| 18 | `id` 가 JSON **number** (문자열 아님) | **compatible** |
| 19 | 검증 오류 상태코드 (§4 결정 반영) | **approved-deviation** — 400 으로 변경 승인됨 |
| 20 | FastAPI 4종 무회귀 | not-tested (Phase 6) |

## 신규 엔드포인트(Spring 에 없음, 가산) — `GET /api/v1/buildings/containing`

2026-11-30 추가. 기존 계약에는 영향이 없다.

| 항목 | 내용 |
|---|---|
| 요청 | `lat`(-90~90), `lon`(-180~180) — 범위 밖·숫자 아님·누락은 400 |
| 응답 | 200, 좌표를 외곽(footprint)에 포함하는 건물 배열(`id,name,latitude,longitude,college,distanceMeters,footprintSource`). 없으면 `[]`(404 아님) |
| 정렬 | 건물 위치점까지 거리 오름차순, 같으면 id |
| 인증 | 공개(`@Public()`) — `/buildings/**` 와 동일 |

> `/api/v1/ai/*` 는 신규 경로이며 **로그인 필요**(Bearer JWT, 2026-11-30). 무토큰·잘못된 토큰 401.
| 주의 | `footprintSource='approx-buffer-20m'` 이면 점 주변 20m **근사** 외곽이다(실제 도면 아님) |

## 신규 엔드포인트(가산) — `GET /api/v1/buildings/{id}/floor-plans`

2026-11-30 추가. 기존 `/floors` 계약은 변경하지 않았다(e2e 로 확인).

| 항목 | 내용 |
|---|---|
| 응답 | 200, `[{floor, source, layout}]` 층 오름차순. 도식이 없으면 `[]`, 건물이 없으면 404, id 가 숫자가 아니면 400 |
| layout | 스키마 v1(FLOOR-PLAN.md). 위치·크기는 도식용 임의 값 |
| 인증 | 공개(`@Public()`) |

## 신규 엔드포인트(가산) — `GET /api/v1/routes`

2026-12-02 추가. 기존 계약 변경 없음. 인증 없음(`@Public()`, 건물 조회와 동일). 설계·한계: [NAVIGATION-ROUTING](../architecture/NAVIGATION-ROUTING.md).

| Query | 타입 | 검증 |
|---|---|---|
| `fromLat` | number, 필수 | -90 ~ 90 |
| `fromLon` | number, 필수 | -180 ~ 180 |
| `toBuildingId` | integer, 필수 | 1 ~ 2147483647 |

200 응답:

```json
{
  "destination": {"id": 2, "name": "도서관"},
  "distanceMeters": 149,
  "durationSeconds": 124,
  "includesSteps": false,
  "startAccessMeters": 4,
  "endAccessMeters": 27,
  "points": [{"latitude": 35.1532, "longitude": 128.0986}],
  "attribution": "© OpenStreetMap contributors (ODbL)"
}
```

(`points` 는 예시에서 첫 점만 표시. 출발 좌표 → 목적지 건물 좌표 순서.)

| 상태 | 조건 |
|---|---|
| 400 | 파라미터 누락·범위 밖 |
| 404 | 건물 없음 (`Building not found`) |
| 422 | 출발지 또는 목적지가 보행로에서 300m 초과, 경로 없음 |

오류 본문은 공통 형식 `{status, error, message}`.

