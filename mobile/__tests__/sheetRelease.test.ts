import {EMPTY_TRACK, releaseVelocity, resolveRelease, trackDirection, trackVelocity, type SheetDirection} from '../src/lib/sheetRelease';

// 영역 높이 800 기준: 펼침 y=0, 접힘 y=600(머리 200), 닫힘 y=800
const EXPANDED = 0;
const COLLAPSED = 600;
const CLOSED = 800;
const DETENTS = [EXPANDED, COLLAPSED, CLOSED];

function release(start: number, at: number, velocity = 0, last: SheetDirection = 0, detents = DETENTS) {
  return resolveRelease({detents, startPosition: start, releasePosition: at, velocity, lastDirection: last});
}

describe('resolveRelease — 되돌리면 취소', () => {
  it('많이 올렸다가 다시 내리며 놓으면(절반을 넘었어도) 원래 접힘', () => {
    expect(release(COLLAPSED, 250, 0, 1)).toBe(COLLAPSED);
  });
  it('되돌리는 방향으로 빠르게 놓아도 넘어가지 않는다', () => {
    expect(release(COLLAPSED, 300, 1500)).toBe(COLLAPSED);
    expect(release(EXPANDED, 300, -1500)).toBe(EXPANDED);
  });
  it('펼침에서 내리다 다시 올리며 놓으면 펼침 유지', () => {
    expect(release(EXPANDED, 450, 0, -1)).toBe(EXPANDED);
  });
  it('닫히는 쪽으로 내리다 되돌려 놓으면 닫지 않는다', () => {
    expect(release(COLLAPSED, 760, -200, -1)).toBe(COLLAPSED);
  });
});

describe('resolveRelease — 한 방향', () => {
  it('짧게 위로 튕기면 펼친다', () => {
    expect(release(COLLAPSED, 585, -700, -1)).toBe(EXPANDED);
  });
  it('천천히라도 충분히(간격의 25%, 최대 96px) 끌면 넘어간다', () => {
    expect(release(COLLAPSED, 600 - 96, 0, -1)).toBe(EXPANDED);
    expect(release(COLLAPSED, 600 - 60, 0, -1)).toBe(COLLAPSED);
  });
  it('펼침 → 아래 = 접힘, 접힘 → 아래 = 닫힘(한 단계씩)', () => {
    expect(release(EXPANDED, 30, 900, 1)).toBe(COLLAPSED);
    expect(release(COLLAPSED, 620, 900, 1)).toBe(CLOSED);
    expect(release(COLLAPSED, 660, 0, 1)).toBe(CLOSED); // 접힘~닫힘 간격 200의 25% = 50
    expect(release(COLLAPSED, 630, 0, 1)).toBe(COLLAPSED);
  });
  it('끝까지 끌어 단계를 지나쳤으면 지나친 곳 기준으로 정한다', () => {
    expect(release(EXPANDED, 640, 0, 1)).toBe(COLLAPSED);
    expect(release(EXPANDED, 700, 0, 1)).toBe(CLOSED);
  });
  it('끝을 넘겨 당겼다 놓으면 끝 단계', () => {
    expect(release(EXPANDED, -40, -300, -1)).toBe(EXPANDED);
    expect(release(COLLAPSED, 640, 0, 1, [EXPANDED, COLLAPSED])).toBe(COLLAPSED);
  });
  it('거의 움직이지 않았고 느리면(탭·떨림) 그대로', () => {
    expect(release(COLLAPSED, 603, 100, 1)).toBe(COLLAPSED);
    expect(release(EXPANDED, 2, 0, 0)).toBe(EXPANDED);
  });
  it('거의 움직이지 않았어도 빠르게 튕겼으면 그 방향으로 한 단계(이동이 끌기 인식 순간에 한꺼번에 들어온 짧은 튕김)', () => {
    // iOS 시뮬레이터 측정: 20pt/40ms 위로 튕김 → 시작 563, 놓은 위치 563, 속도 -500
    expect(release(COLLAPSED, 600, -500, 0)).toBe(EXPANDED);
    expect(release(EXPANDED, 0, 700, 0)).toBe(COLLAPSED);
    expect(release(COLLAPSED, 602, 900, 0)).toBe(CLOSED);
    expect(release(EXPANDED, 0, -900, 0)).toBe(EXPANDED); // 위에 단계가 없으면 그대로
  });
  it('애니메이션 중에 잡았으면 그 목표 단계에서 시작한 것으로 본다', () => {
    // 펼치는 중(목표 0) y=300 에서 잡아 조금 아래로 끌다 놓으면 펼침 기준으로 판단 — 300px 내렸으니 접힘
    expect(release(EXPANDED, 330, 300, 1)).toBe(COLLAPSED);
  });
});

describe('trackDirection', () => {
  const run = (moves: number[]) => moves.reduce((s, t) => trackDirection(s, t), {direction: 0 as SheetDirection, extreme: 0});
  it('한 방향으로 움직이면 그 방향', () => {
    expect(run([-5, -20, -80]).direction).toBe(-1);
  });
  it('반대로 8px 이상 되돌아오면 방향이 바뀐다', () => {
    expect(run([-20, -200, -190]).direction).toBe(1);
  });
  it('손을 뗄 때의 작은 떨림(8px 미만)은 무시한다', () => {
    expect(run([-20, -200, -195]).direction).toBe(-1);
  });
});

// 주변 건물 시트(닫힘 없음) — 영역 800: 접힘 y=730(제목 줄 70), 중간 y=458(70+272), 전체 y=0
describe('resolveRelease — 3단계(접힘·중간·전체)', () => {
  const FULL = 0;
  const MIDDLE = 458;
  const FOLDED = 730;
  const NEARBY = [FULL, MIDDLE, FOLDED];
  const r = (start: number, at: number, velocity = 0, last: SheetDirection = 0) => release(start, at, velocity, last, NEARBY);

  it('짧게 튕기면 바로 다음 단계로 한 단계씩', () => {
    expect(r(FOLDED, 712, -800, -1)).toBe(MIDDLE);
    expect(r(MIDDLE, 440, -800, -1)).toBe(FULL);
    expect(r(FULL, 20, 800, 1)).toBe(MIDDLE);
    expect(r(MIDDLE, 478, 800, 1)).toBe(FOLDED);
  });
  it('천천히 끌면 지나친 단계 + 남은 거리로 정한다', () => {
    expect(r(FOLDED, 600, 0, -1)).toBe(MIDDLE); // 130px: 중간까지 간격 272의 25%(68) 넘음
    expect(r(FOLDED, 420, 0, -1)).toBe(MIDDLE); // 중간을 38px 지나침: 전체까지 96px 안 됨
    expect(r(FOLDED, 300, 0, -1)).toBe(FULL);
    expect(r(FULL, 300, 0, 1)).toBe(MIDDLE);
    expect(r(FULL, 540, 0, 1)).toBe(FOLDED); // 중간을 82px 지나침: 접힘까지 간격 272의 25%(68) 넘음
  });
  it('되돌리면 시작 단계로(지나친 단계가 있어도)', () => {
    expect(r(FOLDED, 200, 0, 1)).toBe(FOLDED);
    expect(r(FOLDED, 380, 1200)).toBe(FOLDED);
    expect(r(FULL, 600, 0, -1)).toBe(FULL);
    expect(r(MIDDLE, 200, 0, 1)).toBe(MIDDLE);
    expect(r(MIDDLE, 650, -900)).toBe(MIDDLE);
  });
  it('접힘에서 아래로 끌어도 닫히지 않는다', () => {
    expect(r(FOLDED, 790, 1500, 1)).toBe(FOLDED);
    expect(r(FOLDED, FOLDED, 1500, 0)).toBe(FOLDED);
  });
  it('제자리 빠른 튕김도 한 단계씩', () => {
    expect(r(FOLDED, FOLDED, -500)).toBe(MIDDLE);
    expect(r(MIDDLE, MIDDLE, -500)).toBe(FULL);
    expect(r(FULL, FULL, 500)).toBe(MIDDLE);
  });
});

describe('손가락 속도 추정(놓을 때 라이브러리 속도가 0 으로 오는 경우)', () => {
  // 16ms 마다 8px 아래로: 500px/s
  const drag = (moves: number, step = 8, dt = 16, t0 = 1000) => {
    let s = trackVelocity(EMPTY_TRACK, 0, t0);
    for (let i = 1; i <= moves; i++) {
      s = trackVelocity(s, i * step, t0 + i * dt);
    }
    return s;
  };
  it('일정하게 움직이면 그 속도', () => {
    expect(drag(6).v).toBeCloseTo(500, 0);
  });
  it('Android 측정: 라이브러리 속도 0 + 방금까지 빠르게 움직였으면 추정 속도로 튕김 판정', () => {
    const s = drag(6);
    expect(releaseVelocity(0, s, s.t + 10, 24)).toBeCloseTo(500, 0);
    // 중간(y=379)에서 목록을 24px 아래로 튕김 → 접힘(651)
    expect(resolveRelease({detents: [0, 379, 651], startPosition: 379, releasePosition: 403, velocity: releaseVelocity(0, s, s.t + 10, 24), lastDirection: 1})).toBe(651);
  });
  it('손가락을 멈췄다 놓으면(마지막 이동이 60ms 보다 오래전) 0 — 라이브러리가 엉뚱한 값을 줘도', () => {
    const s = drag(6);
    expect(releaseVelocity(0, s, s.t + 200, 48)).toBe(0);
    // Android 측정: 전체(0)에서 목록 맨 위를 107px 아래로 끌고 멈춘 뒤 놓음, 라이브러리 속도 -476 → 중간으로 내려가야 한다
    expect(resolveRelease({detents: [0, 379, 651], startPosition: 0, releasePosition: 107, velocity: releaseVelocity(-476, s, s.t + 200, 107), lastDirection: 1})).toBe(379);
  });
  it('이동 중이면 라이브러리 값과 추정 중 큰 값(추정이 낮게 나와도 튕김을 놓치지 않게)', () => {
    const s = drag(6);
    expect(releaseVelocity(900, s, s.t + 10, 48)).toBe(900);
    // Android 측정: 라이브러리 -457, 추정 -398 → -457 로 판정해 다음 단계로
    const slow = drag(6, -6.4, 16);
    expect(releaseVelocity(-457, slow, slow.t + 10, -36)).toBe(-457);
  });
  it('라이브러리 속도 방향이 손가락 이동과 반대면 추정을 쓴다(Android 측정: 위로 끌고 멈춤 → +363)', () => {
    const up = drag(6, -8);
    expect(releaseVelocity(363, up, up.t + 10, -36)).toBeCloseTo(-500, 0);
    expect(releaseVelocity(900, up, up.t + 10, -36)).toBeCloseTo(-500, 0);
  });
  it('시트가 거의 안 움직인 짧은 튕김·이동 표본 없음은 라이브러리 값을 쓴다(iOS 측정: 20pt/40ms → 이동 0, 속도 -500)', () => {
    const s = drag(1, 0);
    expect(releaseVelocity(-500, s, s.t + 5, 0)).toBe(-500);
    expect(releaseVelocity(-500, trackVelocity(EMPTY_TRACK, 0, 1000), 1010, 30)).toBe(-500);
  });
  it('같은 시각에 들어온 이동은 다음 표본에 합쳐 계산한다', () => {
    let s = trackVelocity(EMPTY_TRACK, 0, 1000);
    s = trackVelocity(s, 10, 1000);
    expect(s.y).toBe(0);
    s = trackVelocity(s, 20, 1040);
    expect(s.v).toBeCloseTo(500, 0); // 첫 측정: 20px / 40ms
  });
  it('이동 한 번뿐인 짧은 튕김도 그 속도로 잡힌다', () => {
    const s = trackVelocity(trackVelocity(EMPTY_TRACK, 0, 1000), 12, 1020);
    expect(s.v).toBeCloseTo(600, 0);
  });
});
