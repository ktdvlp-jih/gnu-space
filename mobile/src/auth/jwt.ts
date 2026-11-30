/**
 * JWT 의 exp(만료, 초) 만 읽는 보조 함수. **서명은 검증하지 않는다** — 서명 검증은 서버의 몫이다.
 * 여기서는 "이미 만료된 토큰을 저장소에서 복원하지 않기" 위한 편의 용도로만 쓴다.
 */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64UrlDecode(input: string): string | null {
  const s = input.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (/[^A-Za-z0-9+/]/.test(s) || s.length % 4 === 1) {
    return null;
  }
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const ch of s) {
    acc = (acc << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((acc >> bits) & 0xff);
    }
  }
  return out;
}

/** 만료 시각(epoch 초). 읽을 수 없으면 null */
export function tokenExpiry(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const json = base64UrlDecode(parts[1]);
  if (json === null) {
    return null;
  }
  try {
    const exp = (JSON.parse(json) as {exp?: unknown}).exp;
    return typeof exp === 'number' && Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

/** 만료됐거나 만료 시각을 알 수 없으면 true(= 복원하지 않는다). 시계 오차 대비 여유(초)를 둔다. */
export function isTokenExpired(token: string, nowMs: number = Date.now(), skewSeconds = 60): boolean {
  const exp = tokenExpiry(token);
  return exp === null || exp - skewSeconds <= nowMs / 1000;
}
