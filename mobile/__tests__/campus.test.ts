import {awayFromCampus, awayText, CAMPUS_POINT} from '../src/lib/campus';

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
