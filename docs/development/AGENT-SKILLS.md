# GNU-SPACE Agent Skills 현황

> 최초 작성 2026-11-24 · **갱신 2026-11-26 (설치 완료 반영)**
> 표기: **[확인]** 실제 파일·실행으로 검증 · **[미검증]** 출처·내용 미확인

사용자가 2026-11-26에 Skill·패키지 설치를 승인했다(`MIGRATION-INITIAL-AUDIT.md` §7.1).

---

## 1. 설치 결과 요약 **[확인]**

총 9종, 전부 **프로젝트 범위** `.claude/skills/` (전역 설치 없음).

| Skill | 출처 | 버전 | 설치 위치 |
|---|---|---|---|
| `gnu-space-migration` | 프로젝트 전용 | — | `.claude/skills/` |
| `api-contract-verification` | 프로젝트 전용 | — | `.claude/skills/` |
| `postgis-query` | 프로젝트 전용 | — | `.claude/skills/` |
| `nestjs` | `@nestjs/skills` (`github.com/nestjs/agent-skills`) | 0.1.1 | `.claude/skills/` |
| `nestjs-auth` | 동일 | 0.1.1 | `.claude/skills/` |
| `nestjs-data` | 동일 | 0.1.1 | `.claude/skills/` |
| `nestjs-feature` | 동일 | 0.1.1 | `.claude/skills/` |
| `nestjs-production` | 동일 | 0.1.1 | `.claude/skills/` |
| `nestjs-testing` | 동일 | 0.1.1 | `.claude/skills/` |

### 설치 명령과 검증

```bash
npx -y @nestjs/skills@latest add --agent claude
# → Installed 6 skills (@nestjs/skills@0.1.1) into .claude/skills
```

| 검증 항목 | 결과 |
|---|---|
| 설치 위치 | **프로젝트** `.claude/skills` (CLI `--agent claude` 타깃). `--global` 미사용 **[확인]** |
| 기존 프로젝트 Skill 3종 | **전부 보존** — `--force` 미사용이라 기존 폴더를 덮어쓰지 않음 **[확인]** |
| 라이선스 | 6종 모두 `SKILL.md` frontmatter에 `license: MIT` **[확인]** |
| 함께 설치된 파일 | 각 Skill에 `SKILL.md` + `references/*.md` + `.nestjs-skills` 마커 **[확인]** |
| 권한 우회 | 없음 (`--dangerously-skip-permissions` 미사용) **[확인]** |

---

## 2. 공식 Skill 적용 시 주의 — 버전 격차

| 항목 | 값 |
|---|---|
| Skill 작성 기준 | **NestJS 12** (`nestjs` Skill frontmatter: "Written for NestJS 12 (@nestjs/core 12.x) on Node.js 20+") **[확인]** |
| `nestjs-data` 레시피 검증 환경 | Nest **12.5.1**, `@nestjs/drizzle` 0.0.2, `drizzle-orm`/`drizzle-kit` **1.0.0-rc** **[확인]** |
| 우리 프로젝트 | **NestJS 11.2.11**, `drizzle-orm` 0.45.4 (stable) **[확인]** |

### 실제로 드러난 격차 — 사례 1 **[확인]**

`nestjs-production` Skill 이 권장한 구조화 로그 설정:

```ts
new ConsoleLogger({ json: true, logLevels: [...], redact: ['password','authorization'] })
```

`redact` 는 **NestJS 12 전용**이다. Nest 11 의 `ConsoleLoggerOptions` 에는 존재하지 않아 `TS2769` 로 컴파일 실패했다(가용 필드: `logLevels`, `timestamp`, `prefix`, `json`, `colors`, `context`, `forceConsole`, `compact`, `maxArrayLength`, `maxStringLength`, `sorted`, `depth`, `showHidden`, `breakLength`).

→ 조치: `json: true` + `logLevels` 만 사용하고, **민감값을 애초에 로그에 넣지 않는 방식**으로 대체했다(요청 본문·Authorization 헤더·토큰을 로깅하는 코드를 두지 않음). `main.ts` 에 사유를 주석으로 명기.

> **공식 Skill의 레시피를 그대로 적용하면 안 된다.** Nest 11/12 간 API 차이가 있을 수 있고, `nestjs-data`의 Drizzle 레시피는 **pre-release(`rc`)** 기준이다. Skill `nestjs`가 "what you remember may be a major version behind. Check before relying on memory"라고 경고하듯, 실제 설치 버전의 공식 문서(`docs.nestjs.com/llms.txt` 인덱스 → 해당 챕터 `.md`)를 확인하고 적용한다.

---

## 3. 공식 Skill에서 확보한 — 우리 구현에 직결되는 지침

`CLAUDE.md` §5.1에 따라 `nestjs`, `nestjs-data`, `nestjs-production` 의 `SKILL.md`를 실제로 읽었다. 우리 코드·계약에 직접 영향을 주는 항목만 정리한다.

### 3.1 기존 구현을 확증한 항목

| 지침 | 우리 구현 | 상태 |
|---|---|---|
| "**`@Post()` answers 201.** 생성하지 않는 POST(sign-in)는 `@HttpCode(200)` 필요" | `auth.controller.ts`에 `@HttpCode(HttpStatus.OK)` 적용됨 | **이미 준수** |
| "PostgreSQL `bigint`(`int8`)는 `pg`를 통해 **문자열로 도착**. `bigint({mode:'number'})`는 2^53 미만일 때만" | `types.setTypeParser(INT8, Number)` + `bigserial({mode:'number'})`, 2^53 한계를 DB 인벤토리에 문서화 | **이미 준수** |
| "Cascades in the schema: `onDelete: 'cascade'`" | `schema.ts`에 CASCADE 4건 반영 | **이미 준수** |
| "프로젝트가 이미 ORM을 쓰면 **그대로 유지한다**" | `drizzle-orm` 유지 | **이미 준수** |
| "`Times in UTC` — `timestamptz`" | 전 테이블 `timestamptz` | **이미 준수** |
| "오류 본문을 계약이 고정하면 **전역 예외 필터 1개**" | `all-exceptions.filter.ts` | **이미 준수** |

### 3.2 Phase 2 에서 실제 반영한 항목 **[확인 — 2026-11-26 구현·검증 완료]**

| # | 지침 | 우리 적용 방법 |
|---|---|---|
| 1 | "**Fastify 어댑터를 쓰면 options는 3번째 인자.** 2번째로 넘기면 조용히 무시된다" | `NestFactory.create(AppModule, new FastifyAdapter(), { ...options })` |
| 2 | "`app.enableShutdownHooks()` 없으면 `onModuleDestroy`/`onApplicationShutdown`이 실행되지 않는다" | **필수** — `DatabaseModule`이 `OnApplicationShutdown`으로 pg Pool을 닫으므로, 없으면 커넥션이 누수된다 |
| 3 | "컨테이너에서는 `0.0.0.0`에 listen" | `app.listen(port, '0.0.0.0')` — Docker 배포에 필요 |
| 4 | "`app.enableCors()`를 옵션 없이 호출하면 **모든 origin 허용**" | 기존 Spring에 CORS 설정이 없었다 → **CORS를 켜지 않는다** (계약 유지) |
| 5 | "`@IsOptional()`은 `null`을 통과시킨다. '생략 가능하지만 null은 불가'면 `@ValidateIf((_, v) => v !== undefined)`" | `login.dto.ts`가 `@IsOptional()`을 쓴다. 다만 우리는 null이 DB에 닿지 않고 자격증명 비교에서 401이 되므로 **기존 Spring 동작(401)과 일치**한다. 의도적 사용임을 DTO 주석에 이미 명기 |
| 6 | "**health/ready를 global prefix에서 제외**하고 계약이 본문을 고정하면 정확히 그것을 반환" | `/actuator/health` → `{"status":"UP"}` 고정. `setGlobalPrefix` 미사용(컨트롤러가 `api/v1` 직접 선언) |
| 7 | "`SwaggerModule.setup()`은 Nest 라우터 외부에서 문서를 서빙하므로 **문서 자신의 경로가 목록에 없다**" | 계약상 문제 없음. 단 `/swagger-ui/`가 실제 응답해야 함 |
| 8 | "서버 중지는 PID 또는 포트로. **`pkill -f nest` 금지** (다른 프로젝트 프로세스까지 종료)" | 검증 시 `kill $(lsof -ti tcp:8082 -sTCP:LISTEN)` 사용 |
| 9 | "`ConfigModule.forRoot()`가 `.env`를 로드하지만, **다른 모듈의 `forRoot({...})`에서 읽은 `process.env.X`는 `undefined`**. `forRootAsync({inject:[ConfigService]})`를 써라" | 현재 `database.module.ts`·`auth.module.ts`가 `loadConfig()`를 직접 호출하는 **규칙 위반**과 맞물린다. `registerAsync`/`forRootAsync` + `ConfigService`로 전환 |
| 10 | "트랜잭션 안에서 HTTP 호출을 await 하지 말 것 — 풀을 점유한다" | FastAPI 내부 호출 도입 시 적용 |

### 3.3 채택하지 않을 항목과 사유

| 지침 | 미채택 사유 |
|---|---|
| `@nestjs/drizzle` + `drizzle-orm@rc` | **pre-release(1.0.0-rc) 의존**. 현재 stable 0.45.4에서 정상 동작하며, Skill 자신이 "이미 쓰는 ORM은 유지"라고 권고 |
| `ConfigModule` + **Zod** `validationSchema` | `CLAUDE.md` §6이 Zod 중복 도입을 제한. 환경변수 검증은 **추가 의존성 없는 `validate` 함수**로 구현 |
| `@nestjs/observe` (APM) | 외부 텔레메트리 전송 + 계정 연동 필요. `CLAUDE.md` §4-7 "요청하지 않은 인프라 추가 금지". **결정 항목으로 분리** |
| `@nestjs/terminus` | `/actuator/health` 본문이 계약으로 고정됨. `/ready` 추가는 **결정 항목으로 분리** |
| `@nestjs/throttler` (Rate limit) | 기존 Spring에 없던 기능. **결정 항목으로 분리** |
| `@nestjs/authentication` / `@nestjs/authorization` | 기존 JWT 계약(HS256, `sub`, 24h, `{accessToken, tokenType}`)을 보존해야 함. 1st-party 패키지는 토큰 형식·스토어를 바꿀 수 있다. Skill도 "계약이 고정되면 계약이 패키지 기본값보다 우선"이라고 명시 |
| `@nestjs/platform-node` 어댑터 | 프로젝트 표준이 **Fastify** (`CLAUDE.md` §2) |
| `nest new` 스캐폴드 (ESM + Vitest) | 기존 `backend-nestjs`는 CommonJS + Jest. Skill도 "Follow what an existing project uses" |

---

## 4. 설치된 패키지 **[확인]**

| 패키지 | 버전 | 목적 | 판단 |
|---|---|---|---|
| `@fastify/static` | **10.1.12** | Fastify에서 Swagger UI 정적 자산 서빙. `@nestjs/swagger`의 **optional peer**이며 UI를 띄우려면 필요 | `/swagger-ui/` 경로가 nginx 2종·`local-smoke.sh`의 계약이므로 **필수**. `^10`은 `@nestjs/swagger` 11·12 양쪽 peer 범위를 모두 만족해 Nest 버전 결정과 무관하게 안전 |
| `drizzle-orm` | 0.44.7 → **0.45.4** | **보안 수정** | 아래 §5 |

---

## 5. 보안 — `drizzle-orm` SQL Injection 취약점 해결 **[확인]**

최초 감사에서 `npm audit` 경고 8건을 **[미확인]**으로 남겼다. 조사 결과 그중 1건이 우리 DB 접근 계층을 직접 겨냥한 **high 등급 취약점**이었다.

| 항목 | 내용 |
|---|---|
| 취약점 | Drizzle ORM has SQL injection via improperly escaped SQL identifiers |
| 심각도 | **high / CVSS 7.5** |
| 권고 | `GHSA-gpj5-g38j-94v9` |
| 취약 범위 | `< 0.45.2` |
| 설치되어 있던 버전 | **0.44.7 → 취약** |
| 조치 | **0.45.4로 업그레이드** |
| 검증 | `npx tsc --noEmit` **종료코드 0 / 오류 0건** — 기존 15개 파일 호환 확인 |

### 조치 후 취약점 현황

| 범위 | critical | high | moderate | 총계 |
|---|---:|---:|---:|---:|
| 전체(dev 포함) | 0 | **0** | 7 | 7 |
| **프로덕션 전용 (`--omit=dev`)** | 0 | **0** | **0** | **0** |

남은 7건은 전부 **빌드·개발 도구**(`@nestjs/cli`, `drizzle-kit`, `esbuild`, `glob`, `minimatch`, `@esbuild-kit/*`)이며 런타임 의존성 트리에 포함되지 않는다. `npm audit fix --force`는 breaking change를 유발하므로 실행하지 않았다.

> 이 취약점은 `.claude/rules/02-database-and-postgis.md`의 "문자열 연결로 SQL을 만들지 않는다 / 파라미터 바인딩" 규칙과 직결된다. 우리 코드는 Drizzle `sql` 템플릿의 `$n` 바인딩을 쓰지만, **라이브러리 자체의 identifier 이스케이프 결함**이었으므로 애플리케이션 코드만으로는 방어할 수 없었다.

---

## 6. 아직 작성하지 않은 프로젝트 전용 Skill 3종

`CLAUDE.md` §5.2 기준. 신뢰 가능한 외부 Skill을 확인하지 못했으므로 **직접 작성**해야 한다. 임의로 이름을 만들어 설치하지 않는다.

| Skill | 필요 시점 | 비고 |
|---|---|---|
| `mobile-camera-ar-lifecycle` | 실제 AR 세션 구현 시 | **현재 불필요** — `GSCARModule`은 센서 조회·가용성 확인만 제공하고 ARKit `ARSession`/ARCore `Session`이 미구현이라 카메라 경합이 발생하지 않음 **[확인]** |
| `rn-streaming-validation` | 스트리밍 착수 시 | RN 0.86 `ReadableStream` 지원 여부 선검증 필요 **[미검증]** |
| `mobile-feature-implementation` | 모바일 변경 착수 시 | |

---

## 7. 미설치 — 보류 중인 외부 Skill

| 영역 | 출처 | 판단 | 사유 |
|---|---|---|---|
| React Native Best Practices | `github.com/callstackincubator/agent-skills` | 보류 | 저장소 실존·RN 0.86/Bare RN 적합성 **[미검증]**. 모바일 Phase까지 불필요 |
| Agent Device (시뮬레이터 자동 조작) | `github.com/callstack/agent-device` | 보류 | **Android SDK 미설치**로 Android 검증 불가. iOS 전용 효용 제한 |
| Uniwind 공식 Skill | `github.com/uni-stack/uniwind` | **보류** | Agent Skill 제공 여부 **[미검증]**. 또한 `uniwind`는 `tailwindcss>=4`를 요구하나 프로젝트는 3.4.17이고, NativeWind가 애초에 미사용이라 전환 전제가 성립하지 않음 |
| React Navigation / RN Testing / Drizzle / GitHub Actions | — | 보류 | 공식 NestJS Skill 6종 + 프로젝트 전용 3종과 중복 가능. 실제 부족이 확인될 때 개별 추가 |

> `CLAUDE.md` §5.3 "중복되는 큰 Skill을 여러 개 동시에 설치하지 않는다" 준수.

---

## 8. Skill 적용 기록 (`CLAUDE.md` §5.1 §7)

| 단계 | 수행 |
|---|---|
| 1. 영역 식별 | backend, database, migration, deployment |
| 2. Skill 목록 확인 | 9종의 `name`·`description` 확인 |
| 3. `SKILL.md` 실제 열람 | **프로젝트 3종 + `nestjs`, `nestjs-data`, `nestjs-production`** 전문 읽음 |
| 4. 다중 적용·충돌 확인 | 충돌 2건 발견 → §3.3에 미채택 사유 기록 |
| 5. 안전 원칙 우선 | 공식 Skill의 1st-party 패키지 권장이 기존 API 계약과 충돌하는 지점에서 **계약을 우선**. Skill 자신도 동일 원칙 명시 |
| 6. 누락 Skill | §6의 3종 |
| 7. 결과 기록 | 본 문서 |

### 아직 읽지 않은 Skill

| Skill | 읽을 시점 |
|---|---|
| `nestjs-feature` | Phase 5 (엔드포인트 이전) 착수 시 — 상태코드·오류 본문·검증 |
| `nestjs-auth` | Phase 5-1 (Auth 이전) 착수 시 |
| `nestjs-testing` | Phase 1/5 테스트 작성 시 |
