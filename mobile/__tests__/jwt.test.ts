import {isTokenExpired, tokenExpiry} from '../src/auth/jwt';

// 테스트(Node) 환경 전용 — 앱 코드에서는 쓰지 않는다
declare const Buffer: {from(s: string): {toString(enc: string): string}};
const b64url = (o: object) =>
  Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const makeToken = (payload: object) => `${b64url({alg: 'HS256', typ: 'JWT'})}.${b64url(payload)}.sig`;

describe('jwt exp', () => {
  const now = 1_800_000_000_000; // ms
  const nowSec = now / 1000;

  it('exp 를 읽는다(한글 등 멀티바이트 payload 포함)', () => {
    expect(tokenExpiry(makeToken({sub: '모바일', exp: 1234567890}))).toBe(1234567890);
  });
  it('유효기간이 남았으면 만료가 아니다', () => {
    expect(isTokenExpired(makeToken({exp: nowSec + 3600}), now)).toBe(false);
  });
  it('지났으면 만료, 60초 이내 임박도 만료로 본다(시계 오차)', () => {
    expect(isTokenExpired(makeToken({exp: nowSec - 1}), now)).toBe(true);
    expect(isTokenExpired(makeToken({exp: nowSec + 30}), now)).toBe(true);
  });
  it('읽을 수 없는 토큰은 만료로 취급한다(복원하지 않음)', () => {
    expect(isTokenExpired('abc', now)).toBe(true);
    expect(isTokenExpired('a.b.c', now)).toBe(true);
    expect(isTokenExpired(makeToken({sub: 'x'}), now)).toBe(true); // exp 없음
    expect(isTokenExpired('a.!!!.c', now)).toBe(true);
  });
});
