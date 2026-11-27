import { hashSync } from 'bcryptjs';
import { APP_CONFIG, loadAppConfig } from './configuration';

const TOUCHED = ['NODE_ENV', 'AUTH_MOBILE_PASSWORD_HASH', 'JWT_SECRET'] as const;

describe('loadAppConfig — 운영 로그인 해시 정책', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of TOUCHED) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of TOUCHED) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  });

  const validHash = hashSync('a-real-password', 4);

  describe('운영(NODE_ENV=production)', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'production';
    });

    it('해시가 없으면 부팅 시점에 실패한다 — 개발용 기본 계정이 열리지 않게', () => {
      expect(() => loadAppConfig()).toThrow('AUTH_MOBILE_PASSWORD_HASH 가 필요합니다');
    });

    it('공백만 있는 해시도 없는 것으로 본다', () => {
      process.env.AUTH_MOBILE_PASSWORD_HASH = '   ';

      expect(() => loadAppConfig()).toThrow('AUTH_MOBILE_PASSWORD_HASH 가 필요합니다');
    });

    it('유효한 BCrypt 해시가 있으면 기동된다', () => {
      process.env.AUTH_MOBILE_PASSWORD_HASH = validHash;

      const config = loadAppConfig()[APP_CONFIG];

      expect(config.auth.mobilePasswordHash).toBe(validHash);
    });
  });

  describe('개발·테스트(production 아님)', () => {
    it('해시가 없어도 기동된다 — 개발용 기본 계정 경로', () => {
      const config = loadAppConfig()[APP_CONFIG];

      expect(config.auth.mobilePasswordHash).toBe('');
    });

    it('NODE_ENV=test 에서도 해시 없이 기동된다 (e2e 가 의존)', () => {
      process.env.NODE_ENV = 'test';

      expect(() => loadAppConfig()).not.toThrow();
    });
  });

  describe('해시 형식 검증 — 환경과 무관', () => {
    it.each([
      ['평문 비밀번호', 'mobile123'],
      // compose 가 `$` 를 변수 치환으로 해석하면 해시가 이렇게 훼손된다
      ['`$` 구간이 사라진 해시', validHash.replace(/\$/g, '')],
      ['길이가 짧은 해시', validHash.slice(0, 40)],
      // bcryptjs 는 $2b$ 를 만든다. 치환이 실제로 일어났는지 아래에서 함께 단정한다
      ['지원하지 않는 알고리즘 표기', validHash.replace(/^\$2[aby]\$/, '$2x$')],
    ])('형식이 틀리면 실패한다: %s', (_label, value) => {
      process.env.AUTH_MOBILE_PASSWORD_HASH = value;

      expect(() => loadAppConfig()).toThrow('BCrypt 형식');
    });

    it('픽스처가 의도대로 훼손됐다 — 치환이 no-op 이면 위 테스트가 무의미해진다', () => {
      expect(validHash.replace(/^\$2[aby]\$/, '$2x$')).not.toBe(validHash);
      expect(validHash.replace(/\$/g, '')).not.toBe(validHash);
    });

    it('$2a / $2b / $2y 접두사를 모두 받아들인다', () => {
      for (const prefix of ['$2a$', '$2b$', '$2y$']) {
        process.env.AUTH_MOBILE_PASSWORD_HASH = validHash.replace(/^\$2[aby]\$/, prefix);

        expect(() => loadAppConfig()).not.toThrow();
      }
    });
  });
});
