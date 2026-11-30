# GNU-SPACE 데이터베이스 인벤토리

> 작성: 2026-11-24 · 적용 Skill: `postgis-query`
> 근거: 로컬 PostgreSQL 직접 조회 (`pg_indexes`, `pg_constraint`, `geography_columns`, `flyway_schema_history`, `EXPLAIN ANALYZE`)
> 표기: **[확인]** DB 조회로 검증 · **[소스]** 마이그레이션 SQL 기준 · **[미확인]**

**조사 범위는 로컬 개발 DB다.** 운영 DB는 접근 권한이 없어 전체 **[미확인]**이다. 이 문서의 모든 수치는 로컬 기준이다.

관련: [INITIAL-AUDIT.md](./INITIAL-AUDIT.md) · [API-INVENTORY.md](./API-INVENTORY.md) · [MIGRATION-PLAN.md](./MIGRATION-PLAN.md)

---

## 1. 엔진 및 확장 **[확인]**

| 항목 | 실측값 |
|---|---|
| PostgreSQL | **17.10** (Homebrew, aarch64-apple-darwin24.6.0) |
| PostGIS | **3.6.4** |
| pgvector | **0.8.5** |
| plpgsql | 1.0 |
| DB 이름 / 소유자 | `gnu_space` / `gnuspace` |
| 인코딩 | UTF8 |
| **콜레이션** | **`en_US.UTF-8`** (libc) |

> **콜레이션이 API 계약 요소다.** `GET /buildings/search`의 `ORDER BY b.name ASC` 결과 순서가 이 콜레이션에 종속된다. 다른 콜레이션의 DB로 이전하면 검색 결과 순서가 바뀐다. ICU 콜레이션으로의 임의 변경을 금지한다.

---

## 2. 테이블 — 6개 + Flyway 메타 **[확인]**

`spatial_ref_sys`(PostGIS 시스템 테이블, 소유자 `jeon-ilhun`)는 애플리케이션 테이블이 아니다.

| 테이블 | 행 수 | 쓰기 주체 | 역할 |
|---|---:|---|---|
| `campus` | 1 | Flyway seed | 캠퍼스 (`경상국립대학교`) |
| `building` | **58** | `scripts/migrate-sqlite-to-pg` | 건물 + geography 좌표 |
| `building_alias` | **77** | 동일 | 동번호·별칭 검색 (`30동` 등) |
| `department` | **12** | 동일 | 학과·호실 |
| `floor_map` | **3** | 동일 | 층별 지도 |
| `campus_document` | **58** | **FastAPI** (`POST /embeddings/sync`) + `scripts/seed-rag` | RAG 문서 + 임베딩 |
| `flyway_schema_history` | 2 | Flyway | 마이그레이션 이력 |

### 데이터 소유권 경계 — 전환 시 준수

| 서비스 | 읽기 | 쓰기 |
|---|---|---|
| **NestJS** (예정) | `campus`, `building`, `building_alias`, `department`, `floor_map` | **없음** (현재 전 API가 조회 전용) |
| **FastAPI** | `campus_document`, `building`(폴백 조회) | **`campus_document`** |

> 기존 Spring Boot API는 **전부 읽기 전용**이다(`@Transactional(readOnly=true)`, INSERT/UPDATE/DELETE 경로 없음). NestJS 전환 시에도 쓰기 API를 임의로 추가하지 않는다. **[확인]**
> `campus_document`는 FastAPI 전용 쓰기 영역이다. NestJS에서 중복 INSERT 하지 않는다.

---

## 3. 컬럼 정의 **[소스: V1/V2 + 확인: DB]**

### `building` — 핵심 테이블

| 컬럼 | 타입 | NULL | 비고 |
|---|---|---|---|
| `id` | `BIGSERIAL` | N | PK. **JSON에서 number로 직렬화돼야 함** |
| `campus_id` | `BIGINT` | N | FK → `campus(id)` (CASCADE 없음) |
| `legacy_build_num` | `INTEGER` | N | 레거시 동번호 |
| `name` | `VARCHAR(100)` | N | |
| `location` | **`GEOGRAPHY(Point, 4326)`** | **N** | §4 참조 |
| `college` | `VARCHAR(50)` | **Y** | 단과대 |
| `wifi` | `BOOLEAN` | N | `DEFAULT FALSE` |
| `image_url` | `TEXT` | **Y** | Flickr URL |
| `description` | `TEXT` | **Y** | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | N | `DEFAULT NOW()`. **API 응답에 노출되지 않음** |

### 기타 테이블 요약

| 테이블 | 주요 컬럼 |
|---|---|
| `campus` | `id`, `name VARCHAR(100) NOT NULL`, `bounds GEOMETRY(Polygon,4326)` nullable, timestamps |
| `building_alias` | `id`, `building_id`, `alias_name VARCHAR(100) NOT NULL`, `created_at` |
| `department` | `id`, `building_id`, `dept_name VARCHAR(100) NOT NULL`, `room_number INTEGER` nullable, `description TEXT` nullable, `web_page VARCHAR(500)` nullable, timestamps |
| `floor_map` | `id`, `building_id`, `floor INTEGER NOT NULL`, `map_path TEXT` nullable, `layout_data JSONB` nullable, timestamps |
| `campus_document` | `id`, `campus_id`, `title VARCHAR(200) NOT NULL`, `content TEXT NOT NULL`, `source_type VARCHAR(50)` nullable, **`embedding vector(1536)`** nullable, timestamps |

> `campus.bounds`는 `GEOMETRY(Polygon,4326)`이고 `building.location`은 `GEOGRAPHY(Point,4326)`다. **두 타입이 혼재**하므로 전환 시 혼동하지 않는다. `campus.bounds`는 현재 어느 API에서도 사용되지 않는다. **[확인]**

---

## 4. PostGIS 검증 **[확인]**

### 4.1 컬럼 메타데이터 — `geography_columns` 조회 결과

| 항목 | 값 |
|---|---|
| 테이블 / 컬럼 | `building` / `location` |
| 타입 | **`Point`** |
| **SRID** | **4326** (WGS84) |
| 저장 좌표 순서 | **(longitude, latitude)** — `ST_MakePoint(lon, lat)` |
| 추출 | `latitude = ST_Y(location::geometry)`, `longitude = ST_X(location::geometry)` |
| NULL 허용 | **불가** (`NOT NULL`) → NULL 좌표 케이스 발생 불가 |
| 거리 단위 | **meter** (geography 타입) |

`location IS NULL` 건수 **0건** 확인. 좌표 실측 범위: `lat 35.15049 ~ 35.159073`, `lon 128.092484 ~ 128.104446` — 모두 캠퍼스 내 유효 범위.

### 4.2 공간 인덱스 — 실제 사용 확인

`idx_building_location` = `USING gist (location)`

`EXPLAIN (ANALYZE, BUFFERS)` 실행 결과 (radius 300m):

```text
Sort  (actual time=17.060..17.061 rows=26)
  Sort Key: st_distance(location, '...'::geography, true)
  ->  Bitmap Heap Scan on building b  (actual time=16.994..17.042 rows=26)
        Filter: st_dwithin(location, '...'::geography, '300'::double precision, true)
        Rows Removed by Filter: 12
        ->  Bitmap Index Scan on idx_building_location  (actual time=0.016..0.016 rows=76)
              Index Cond: (location && _st_expand('...'::geography, '300'::double precision))
```

- **GIST 인덱스가 실제로 사용된다** (`Bitmap Index Scan on idx_building_location`).
- `_st_expand` 바운딩박스로 76행 선별 → `st_dwithin` 정밀 필터로 12행 제거 → 26행.
- `st_dwithin`/`st_distance`의 마지막 인자가 `true` = **`use_spheroid` 기본값**. 즉 기존 필터·정렬은 **spheroid** 기준이다.
- 58행 규모라 성능 수치는 의미가 없다. **운영 규모 성능 주장 불가** **[미확인]**

### 4.3 경계값 검증 매트릭스

기준점 `(lon 128.0985, lat 35.1545)`:

| 입력 | 결과 | 판정 |
|---|---:|---|
| `radius=0` | **0건** | 정상 |
| `radius=1` | 0건 | 정상 |
| `radius=1.4096` | 1건 | 최근접(71번) 포함 |
| `radius=1.4097` | 1건 | 동일 |
| `radius=300` | **26건** | **베이스라인 응답 26건과 일치** |
| `radius=100000` | 58건 (전체) | 상한 없음 확인 |
| 서울 좌표, 300m | 0건 | 결과 없음 정상 |

> **경계 해석 주의:** 71번 건물의 sphere 거리는 `1.40964421`인데 `radius=1.4096`(그보다 작은 값)에서도 포함된다. `ST_DWithin`이 **spheroid** 거리(`1.40711392`)로 판정하기 때문이다. **필터 기준(spheroid)과 응답 `distanceMeters` 값(sphere)이 서로 다른 계산**임을 전환 시 반드시 유지해야 한다 — 자세한 근거는 [API-INVENTORY.md §3.3](./API-INVENTORY.md) 참조.

### 4.4 미검증 항목 **[미확인]**

- 위도 ±90 / 경도 ±180 경계 입력 시 동작
- 음수 radius 입력 시 동작
- 동일 거리 건물의 정렬 안정성 (현재 데이터에 동일 거리 쌍 없음)
- 운영 데이터 규모에서의 실행 계획

---

## 5. pgvector 검증 **[확인]**

| 항목 | 실측값 |
|---|---|
| 컬럼 | `campus_document.embedding` |
| 타입 | **`vector(1536)`** — 문서 주장과 **일치** |
| NULL 허용 | 가능 |
| 인덱스 | `idx_campus_document_embedding` = **`USING hnsw (embedding vector_cosine_ops)`** |
| 거리 연산자 | `<=>` (코사인) — `ai-service/app/db.py` |
| 유사도 계산 | `1 - (embedding <=> $1::vector) AS score` |
| 임베딩 모델 | `text-embedding-3-small` (1536차원) — **컬럼 차원과 일치** |

**인덱스 타입(hnsw/cosine)과 쿼리 연산자(`<=>`)와 모델 차원(1536)이 모두 정합**하다.

### 위험

- OpenAI 키 부재 시 `ai_client.create_embedding()`이 **`[0.0]*1536` 더미 벡터**를 반환하고, `POST /embeddings/sync`가 이를 그대로 INSERT 한다. 영벡터는 코사인 거리가 정의되지 않아 유사도 검색을 오염시킨다. **[소스]**
- 현재 `campus_document` 58행의 임베딩이 실제 벡터인지 더미인지 **[미확인]** (내용 조회는 비용·범위 밖).
- 모델 변경 시 1536 차원 호환성과 기존 벡터 재생성 필요성을 먼저 확인해야 한다.

---

## 6. 인덱스 전체 — 16개 **[확인]**

| 테이블 | 인덱스 | 정의 |
|---|---|---|
| `building` | `building_pkey` | UNIQUE btree (id) |
| | `building_campus_id_legacy_build_num_key` | UNIQUE btree (campus_id, legacy_build_num) |
| | `idx_building_campus` | btree (campus_id) |
| | **`idx_building_location`** | **gist (location)** |
| | `idx_building_name` | btree (name) |
| `building_alias` | `building_alias_pkey` | UNIQUE btree (id) |
| | `building_alias_building_id_alias_name_key` | UNIQUE btree (building_id, alias_name) |
| | `idx_building_alias_name` | btree (alias_name) |
| `campus` | `campus_pkey` | UNIQUE btree (id) |
| `campus_document` | `campus_document_pkey` | UNIQUE btree (id) |
| | `idx_campus_document_campus` | btree (campus_id) |
| | **`idx_campus_document_embedding`** | **hnsw (embedding vector_cosine_ops)** |
| `department` | `department_pkey` | UNIQUE btree (id) |
| | `idx_department_building` | btree (building_id) |
| `floor_map` | `floor_map_pkey` | UNIQUE btree (id) |
| | `floor_map_building_id_floor_key` | UNIQUE btree (building_id, floor) |

> **검색 인덱스 활용 한계:** `idx_building_name`은 btree라 `lower(name) LIKE '%...%'`(선행 와일드카드)에 **사용될 수 없다.** `idx_building_alias_name`도 동일하다. 즉 현재 검색은 58행 Seq Scan이다. 데이터 규모가 작아 문제되지 않으나, 전환 후 개선(trigram GIN 등)을 제안할 경우 **측정 근거와 별도 승인**이 필요하다. 이번 전환 범위 밖이다.

---

## 7. 외래키 — 5개 **[확인]**

| 테이블 | 제약 | 정의 |
|---|---|---|
| `building` | `building_campus_id_fkey` | FK (campus_id) → `campus(id)` — **CASCADE 없음** |
| `building_alias` | `building_alias_building_id_fkey` | FK (building_id) → `building(id)` **ON DELETE CASCADE** |
| `department` | `department_building_id_fkey` | FK (building_id) → `building(id)` **ON DELETE CASCADE** |
| `floor_map` | `floor_map_building_id_fkey` | FK (building_id) → `building(id)` **ON DELETE CASCADE** |
| `campus_document` | `campus_document_campus_id_fkey` | FK (campus_id) → `campus(id)` **ON DELETE CASCADE** |

UNIQUE 제약 3개: `building(campus_id, legacy_build_num)`, `building_alias(building_id, alias_name)`, `floor_map(building_id, floor)`. CHECK 제약은 **없음**.

---

## 8. Flyway 마이그레이션 현황 **[확인]**

```text
rank | version | description     | type | success | installed_on
-----+---------+-----------------+------+---------+---------------------------
   1 | 1       | init            | SQL  | t       | 2026-09-12 01:20:11.150317
   2 | 2       | campus document | SQL  | t       | 2026-09-12 01:20:11.244585
```

| 항목 | 값 |
|---|---|
| 파일 위치 | `backend/src/main/resources/db/migration/` |
| 파일 | `V1__init.sql`, `V2__campus_document.sql` |
| 적용 상태 | **2건 모두 `success = t`** |
| 실행 주체 | Spring Boot 기동 시 (`spring.flyway.enabled: true`) |
| Hibernate DDL | `ddl-auto: validate` — 스키마를 변경하지 않고 검증만 |
| Baseline 설정 | 없음 (처음부터 Flyway로 생성) |

### 전환 시 절대 금지 (`CLAUDE.md` §4·§7)

- `flyway_schema_history` 초기화·행 삭제·수정
- `V1__init.sql` / `V2__campus_document.sql` 내용 변경 (적용된 마이그레이션의 의미 변경)
- `DROP TABLE` / `TRUNCATE` / DB 초기화
- 기존 행·ID 변경

### 마이그레이션 소유권 전환 — 제안 (승인 필요)

현재 Spring Boot가 Flyway를 실행한다. Spring Boot를 비활성화하면 **스키마 변경 수단이 사라진다.**

| 단계 | 내용 |
|---|---|
| 1 | `V1`·`V2` 파일을 **삭제하지 않고 보존** — 적용된 스키마의 역사적 정본 |
| 2 | Drizzle 스키마(`backend-nestjs/src/database/schema.ts`)를 현재 DB와 1:1 대조 검증 (geography/vector는 `customType`) |
| 3 | `0000_baseline.sql`을 작성 — 내용은 V1+V2와 동등하되 **전부 `IF NOT EXISTS`** 로 작성하고 `campus` seed는 `WHERE NOT EXISTS` 가드 |
| 4 | 기존 DB에 drizzle migrate 실행 → 모든 DDL이 no-op이 되고 `__drizzle_migrations` 저널에만 기록 = **Baseline 성립, 기존 DB 무변경** |
| 5 | 신규 DB(테스트·CI)에서는 동일 파일이 스키마를 생성 |
| 6 | 이후 변경은 Drizzle 단독 소유. Flyway는 더 이동하지 않음 |

**검증 순서:** 테스트 DB에서 먼저 1회 성공 → 로컬 개발 DB → 운영은 별도 승인. 두 도구가 같은 변경을 중복 적용하지 않도록 **Spring Boot와 NestJS를 동시에 기동하지 않는다**(Spring 기동 시 Flyway가 다시 돌 수 있음).

> 3~6단계는 **아직 수행하지 않았다.** 현재 `backend-nestjs/`에 `drizzle.config.ts`와 마이그레이션 파일이 **없다.** **[확인]**

---

## 9. Drizzle 스키마 대조 상태

`backend-nestjs/src/database/schema.ts`가 작성되어 있다(6개 테이블). 타입체크는 통과하나 **실제 DB와의 1:1 대조 검증은 미실시** **[미확인]**.

| 항목 | 현재 구현 | 검증 필요 |
|---|---|---|
| `location` | `customType` → `geography(Point,4326)` | 실제 쿼리 동작 |
| `embedding` | `customType` → `vector(1536)` | 실제 쿼리 동작 |
| `campus.bounds` | `customType` → `geometry(Polygon,4326)` | 미사용이라 영향 낮음 |
| `id` 계열 | `bigserial({mode:'number'})` | int8 → number 변환 |
| int8 파서 | `types.setTypeParser(INT8, Number)` 전역 설정 | **값 > 2^53 에서 정밀도 손실** — 현재 id < 1000이라 안전하나 문서화 필요 |
| FK `onDelete` | CASCADE 4건 반영 | DDL 생성 시에만 의미 |
| timestamps | `withTimezone: true` | API 미노출 |

---

## 10. 데이터 품질 과제 (전환 범위 밖, 별도 과제)

| 항목 | 현황 | 비고 |
|---|---|---|
| `floor_map` | 3행뿐, `map_path`가 전부 `"TODO"` | 건물 59(1층), 71(3·4층). 레거시 4층 하드코딩과 불일치 |
| `department` | 12행 | 건물 58개 대비 희소 |
| `campus_document` | 58행, 임베딩 실효성 미확인 | 더미 벡터 혼입 가능성 |
| `building.description` | 상당수 NULL (71번 확인) | |
| `campus.bounds` | NULL, 미사용 | |

이 항목들은 **API 계약 전환과 무관**하다. 전환 중 데이터를 수정하지 않는다.

## 0001_building_footprint (2026-11-30, 가산 마이그레이션)

| 항목 | 내용 |
|---|---|
| 컬럼 | `building.footprint geography(Polygon,4326)` NULL 허용, `building.footprint_source varchar(30)` NULL 허용 |
| 인덱스 | `idx_building_footprint` GIST(footprint) |
| 트리거 | `trg_building_default_footprint` (BEFORE INSERT OR UPDATE OF location) — footprint 가 NULL 이면 `ST_Buffer(location, 20)` 근사값으로 채우고 source=`approx-buffer-20m`. 위치가 바뀌면 근사 외곽만 재계산(다른 source 의 실제 도면은 보존) |
| 백필 | footprint IS NULL 인 기존 행만 채움 |
| 재실행 | 안전(IF NOT EXISTS / OR REPLACE / 조건부 UPDATE) — 직접 2회 실행으로 확인 |
| Spring 호환 | `ddl-auto: validate` 는 엔티티 매핑 컬럼만 검사하므로 추가 컬럼은 무해 **[확인: 설정]**. Flyway 이력 변경 없음 |
| 검증 | 일회용 DB 에서 백필·트리거 INSERT·위치 UPDATE 추종·survey 보존·NULL 0건 확인 **[확인]**. **개발/운영 DB 에는 적용하지 않았다**(DB 쓰기는 사전 승인 사항) |
| 계획 | `ST_Covers` 가 `idx_building_footprint` 의 Index Scan 을 쓴다(4행 DB 의 EXPLAIN **[확인]**, 58행 규모의 성능 측정은 **[미실행]**) |

## 0002_floor_plan (2026-11-30, 가산 마이그레이션)

| 항목 | 내용 |
|---|---|
| 테이블 | `floor_plan(id, building_id FK→building ON DELETE CASCADE, floor, layout JSONB, source, created_at, updated_at)`, UNIQUE(building_id, floor), 인덱스 `idx_floor_plan_building` |
| 기존 영향 | 없음(`floor_map` 불변). 재실행 안전(IF NOT EXISTS) |
| 시드 | `seeds/0001_floor_plan_sample_30.sql` — 30동 1~4층, 멱등 |
| 적용 | 로컬 개발 DB 에 적용·시드(사용자 승인: "로컬이니 적용"), 적용 전후 기존 건수 동일 확인 |
