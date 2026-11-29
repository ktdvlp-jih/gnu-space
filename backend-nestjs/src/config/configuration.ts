import { ConfigService } from '@nestjs/config';

export const APP_CONFIG = 'app';

/** HS256 키 최소 길이. 기존 Spring JJWT `Keys.hmacShaKeyFor` 와 동일한 제약. */
const MIN_JWT_SECRET_BYTES = 32;

/** BCrypt 해시: `$2a|2b|2y$<cost 2자리>$<salt 22자 + hash 31자 = 53자>` */
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

export interface DatabaseConfig {
  host: string;
  port: number;
  name: string;
  user: string;
  password: string;
}

export interface AppConfig {
  port: number;
  database: DatabaseConfig;
  jwt: { secret: string; expirationMs: number };
  auth: { mobileUsername: string; mobilePasswordHash: string };
  /** 내부 AI 서비스(FastAPI) 호출 설정. 모바일은 이 서비스를 직접 호출하지 않는다. */
  ai: {
    baseUrl: string;
    internalApiKey: string;
    timeoutMs: number;
    /** SSE 스트림 전체 상한. 일반 호출 timeout 보다 길다. */
    streamTimeoutMs: number;
  };
}

function requireNumber(raw: string | undefined, fallback: number, key: string): number {
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${key} 는 숫자여야 합니다 (받은 값: 숫자 아님)`);
  }
  return parsed;
}

/**
 * 환경변수 키는 기존 Spring Boot(application.yml)와 동일하게 유지한다.
 * docker-compose / GitHub Actions 가 그대로 동작해야 하기 때문.
 *
 * ConfigModule 의 `load` 팩토리로만 호출한다. 다른 모듈에서 process.env 를
 * 직접 읽지 말고 ConfigService 를 주입받아 `appConfigFrom()` 으로 접근한다.
 */
export function loadAppConfig(): Record<string, AppConfig> {
  const secret =
    process.env.JWT_SECRET ?? 'change-me-gnu-space-jwt-secret-key-min-32chars';

  // 짧은 비밀키는 부팅 시점에 실패시킨다. 길이를 맞추려고 해시·패딩하지 않는다.
  if (Buffer.byteLength(secret, 'utf8') < MIN_JWT_SECRET_BYTES) {
    throw new Error(
      `JWT_SECRET 이 ${MIN_JWT_SECRET_BYTES}바이트 미만입니다. HS256 서명에 사용할 수 없습니다.`,
    );
  }

  const passwordHash = (process.env.AUTH_MOBILE_PASSWORD_HASH ?? '').trim();

  // 운영에서는 해시가 필수다. 비어 있으면 개발용 기본 계정(mobile/mobile123)이
  // 통하게 되므로 부팅 시점에 실패시킨다 (2026-11-28 정책 결정).
  if (process.env.NODE_ENV === 'production' && passwordHash.length === 0) {
    throw new Error(
      'AUTH_MOBILE_PASSWORD_HASH 가 필요합니다. 운영(NODE_ENV=production)에서는 ' +
        '개발용 기본 계정을 허용하지 않습니다.',
    );
  }

  // 형식이 깨진 해시는 조용히 로그인 실패로 이어진다. docker compose 가 `$` 를
  // 변수 치환으로 해석해 해시를 훼손하는 경우가 대표적이라 부팅 시점에 잡는다.
  if (passwordHash.length > 0 && !BCRYPT_HASH_PATTERN.test(passwordHash)) {
    throw new Error(
      'AUTH_MOBILE_PASSWORD_HASH 가 BCrypt 형식($2a/$2b/$2y$..)이 아닙니다. ' +
        '.env 에서는 값을 작은따옴표로 감싸 `$` 가 치환되지 않게 하세요.',
    );
  }

  return {
    [APP_CONFIG]: {
      port: requireNumber(process.env.SERVER_PORT, 8080, 'SERVER_PORT'),
      database: {
        host: process.env.DB_HOST ?? 'localhost',
        port: requireNumber(process.env.DB_PORT, 5432, 'DB_PORT'),
        name: process.env.DB_NAME ?? 'gnu_space',
        user: process.env.DB_USER ?? 'gnuspace',
        password: process.env.DB_PASSWORD ?? 'gnuspace_secret',
      },
      jwt: {
        secret,
        expirationMs: requireNumber(
          process.env.JWT_EXPIRATION_MS,
          86400000,
          'JWT_EXPIRATION_MS',
        ),
      },
      auth: {
        mobileUsername: process.env.AUTH_MOBILE_USERNAME ?? 'mobile',
        mobilePasswordHash: passwordHash,
      },
      ai: {
        baseUrl: (process.env.AI_SERVICE_URL ?? 'http://localhost:8003').replace(/\/+$/, ''),
        internalApiKey: process.env.INTERNAL_API_KEY ?? '',
        timeoutMs: requireNumber(process.env.AI_TIMEOUT_MS, 30000, 'AI_TIMEOUT_MS'),
        streamTimeoutMs: requireNumber(
          process.env.AI_STREAM_TIMEOUT_MS,
          120000,
          'AI_STREAM_TIMEOUT_MS',
        ),
      },
    },
  };
}

/** ConfigService 에서 검증된 설정을 꺼낸다. 키가 없으면 부팅 시점에 실패한다. */
export function appConfigFrom(config: ConfigService): AppConfig {
  return config.getOrThrow<AppConfig>(APP_CONFIG);
}
