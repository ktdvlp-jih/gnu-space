/**
 * GNU SPACE 디자인 토큰 — 2026-12 시안(claude.ai 디자인 캔버스 "GNU SPACE – 탐색 화면 시안") 기준.
 * 색·라운드·글꼴은 여기서만 정의하고 화면은 이 값을 쓴다.
 */
export const colors = {
  primary: '#0B57B5',
  accent: '#2F80ED',
  primarySoft: '#E8F0FB',
  bg: '#F6F8FB',
  surface: '#FFFFFF',
  text: '#111827',
  textSub: '#6B7280',
  textMuted: '#374151',
  line: '#E5E7EB',
  ink: '#111827',
  danger: '#B91C1C',
  warn: '#A15C00',
} as const;

export const radius = {
  sheet: 28,
  card: 20,
  thumb: 14,
  pill: 999,
} as const;

/**
 * Pretendard(SIL OFL 1.1) — 굵기마다 별도 파일이라 fontWeight 대신 fontFamily 로 고른다
 * (Android 는 assets/fonts 의 파일 이름으로만 찾고 fontWeight 로 다른 파일을 고르지 않는다).
 */
export const fonts = {
  medium: 'Pretendard-Medium',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
  extrabold: 'Pretendard-ExtraBold',
} as const;

export type FontWeight = keyof typeof fonts;

export const shadow = {
  card: {
    shadowColor: '#111827',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    elevation: 2,
  },
  float: {
    shadowColor: '#111827',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: {width: 0, height: 8},
    elevation: 8,
  },
} as const;

/** 떠 있는 탭바 높이(px). 화면은 이만큼 + 하단 안전 영역을 비워 둔다. */
export const TAB_BAR_HEIGHT = 66;
