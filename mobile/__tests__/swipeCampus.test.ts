import {awayFromCampus, awayText, CAMPUS_POINT} from '../src/lib/campus';
import {swipeDirection} from '../src/lib/swipe';

describe('swipeDirection', () => {
  it('충분히 끌거나 빠르게 튕기면 방향을 정한다', () => {
    expect(swipeDirection(-40, 0)).toBe('up');
    expect(swipeDirection(40, 0)).toBe('down');
    expect(swipeDirection(-12, -0.8)).toBe('up');
    expect(swipeDirection(12, 0.8)).toBe('down');
  });
  it('탭이거나 짧고 느리면 아무 것도 하지 않는다', () => {
    expect(swipeDirection(3, 2)).toBeNull();
    expect(swipeDirection(15, 0.1)).toBeNull();
  });
  it('되돌리는 중(속도 반대)이면 이동 방향만 본다', () => {
    expect(swipeDirection(60, -1)).toBe('down');
    expect(swipeDirection(-15, 1)).toBeNull();
  });
});

describe('awayFromCampus', () => {
  it('캠퍼스 근처·위치 없음은 null', () => {
    expect(awayFromCampus(null)).toBeNull();
    expect(awayFromCampus(CAMPUS_POINT)).toBeNull();
    expect(awayFromCampus({latitude: 35.162, longitude: 128.0986})).toBeNull(); // 약 1km
  });
  it('서울에서는 약 286km', () => {
    const d = awayFromCampus({latitude: 37.5665, longitude: 126.978})!;
    expect(awayText(d)).toBe('약 286km');
    expect(awayText(2300)).toBe('약 2.3km');
  });
});
