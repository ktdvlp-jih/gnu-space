import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { hashSync } from 'bcryptjs';
import { APP_CONFIG, AppConfig } from '../../config/configuration';
import { AuthService } from './auth.service';

const TEST_SECRET = 'test-secret-that-is-at-least-32-bytes-long';
const EXPIRATION_MS = 86400000;

function configOf(auth: AppConfig['auth']): Partial<ConfigService> {
  const value: AppConfig = {
    port: 8080,
    database: { host: 'localhost', port: 5432, name: 'x', user: 'x', password: 'x' },
    jwt: { secret: TEST_SECRET, expirationMs: EXPIRATION_MS },
    auth,
    ai: { baseUrl: 'http://localhost:8003', internalApiKey: '', timeoutMs: 30000, streamTimeoutMs: 120000 },
  };
  return {
    getOrThrow: ((key: string) => {
      if (key !== APP_CONFIG) {
        throw new Error(`예상하지 않은 설정 키: ${key}`);
      }
      return value;
    }) as ConfigService['getOrThrow'],
  };
}

async function serviceWith(auth: AppConfig['auth']): Promise<AuthService> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      JwtModule.register({
        secret: TEST_SECRET,
        signOptions: { expiresIn: Math.floor(EXPIRATION_MS / 1000) },
      }),
    ],
    providers: [
      AuthService,
      { provide: ConfigService, useValue: configOf(auth) },
    ],
  }).compile();
  return moduleRef.get(AuthService);
}

const DEV_AUTH: AppConfig['auth'] = { mobileUsername: 'mobile', mobilePasswordHash: '' };

describe('AuthService', () => {
  describe('해시 미설정(개발 기본 계정) — mobilePasswordHash 가 공백', () => {
    it('mobile/mobile123 이면 Bearer 토큰을 발급한다', async () => {
      const service = await serviceWith(DEV_AUTH);
      const result = service.login({ username: 'mobile', password: 'mobile123' });

      expect(result.tokenType).toBe('Bearer');
      expect(typeof result.accessToken).toBe('string');
      expect(result.accessToken.length).toBeGreaterThan(0);
    });

    it('비밀번호가 틀리면 401 "인증 실패"', async () => {
      const service = await serviceWith(DEV_AUTH);

      expect(() => service.login({ username: 'mobile', password: 'wrong' }))
        .toThrow(new UnauthorizedException('인증 실패'));
    });

    it('사용자명이 틀리면 401', async () => {
      const service = await serviceWith(DEV_AUTH);

      expect(() => service.login({ username: 'other', password: 'mobile123' }))
        .toThrow(UnauthorizedException);
    });

    // 기존 Spring 계약: 빈 본문은 400 이 아니라 401 이다 (API-INVENTORY.md 3.6)
    it('빈 본문(username·password 누락)은 400 이 아니라 401 이다', async () => {
      const service = await serviceWith(DEV_AUTH);

      expect(() => service.login({})).toThrow(new UnauthorizedException('인증 실패'));
    });

    it('null 값도 401 로 처리된다 (@IsOptional 이 null 을 통과시키므로)', async () => {
      const service = await serviceWith(DEV_AUTH);

      expect(() => service.login({ username: undefined, password: undefined }))
        .toThrow(UnauthorizedException);
    });
  });

  describe('해시 설정됨 — BCrypt 비교 경로', () => {
    // 테스트 비용을 낮추기 위해 낮은 cost 를 쓴다 (기본 10 은 느리다)
    const hashed: AppConfig['auth'] = {
      mobileUsername: 'mobile',
      mobilePasswordHash: hashSync('real-password', 4),
    };

    it('해시와 일치하면 토큰을 발급한다', async () => {
      const service = await serviceWith(hashed);
      const result = service.login({ username: 'mobile', password: 'real-password' });

      expect(result.tokenType).toBe('Bearer');
    });

    it('해시가 설정되면 개발 기본 비밀번호는 더 이상 통하지 않는다', async () => {
      const service = await serviceWith(hashed);

      expect(() => service.login({ username: 'mobile', password: 'mobile123' }))
        .toThrow(UnauthorizedException);
    });

    it('설정된 mobileUsername 과 다르면 401', async () => {
      const service = await serviceWith({ ...hashed, mobileUsername: 'someone-else' });

      expect(() => service.login({ username: 'mobile', password: 'real-password' }))
        .toThrow(UnauthorizedException);
    });
  });

  describe('발급 토큰 사양 — 기존 Spring JJWT 와 동일해야 한다', () => {
    it('alg=HS256, sub=username, exp-iat=86400초', async () => {
      const service = await serviceWith(DEV_AUTH);
      const { accessToken } = service.login({ username: 'mobile', password: 'mobile123' });

      const [rawHeader, rawPayload] = accessToken.split('.');
      const header = JSON.parse(Buffer.from(rawHeader, 'base64url').toString()) as {
        alg: string;
      };
      const payload = JSON.parse(Buffer.from(rawPayload, 'base64url').toString()) as {
        sub: string;
        iat: number;
        exp: number;
      };

      expect(header.alg).toBe('HS256');
      expect(payload.sub).toBe('mobile');
      expect(payload.exp - payload.iat).toBe(EXPIRATION_MS / 1000);
    });
  });

  describe('verify', () => {
    it('자신이 발급한 토큰의 sub 를 돌려준다', async () => {
      const service = await serviceWith(DEV_AUTH);
      const { accessToken } = service.login({ username: 'mobile', password: 'mobile123' });

      expect(service.verify(accessToken)).toBe('mobile');
    });

    it('위조된 토큰은 예외를 던진다', async () => {
      const service = await serviceWith(DEV_AUTH);
      const forged = new JwtService({ secret: 'a-different-secret-at-least-32-bytes!!' })
        .sign({ sub: 'attacker' });

      expect(() => service.verify(forged)).toThrow();
    });
  });
});
