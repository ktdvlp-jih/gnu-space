import {buildNearbyCards, formatDistance, matchesChip} from '../src/lib/nearbyList';
import type {BuildingSummary, NearbyBuilding} from '../src/types/building';

const near = (id: number, name: string, college: string | null, d: number): NearbyBuilding => ({
  id, name, college, distanceMeters: d, latitude: 35, longitude: 128,
});

describe('nearbyList', () => {
  it('거리순 정렬 + 이미지·동 번호 결합(없으면 null)', () => {
    const all = [{id: 1, name: 'A', legacyBuildNum: 30, imageUrl: 'u', latitude: 0, longitude: 0, college: null, wifi: false}] as BuildingSummary[];
    const cards = buildNearbyCards([near(2, 'B', null, 200), near(1, 'A', null, 80)], all);
    expect(cards.map(c => c.id)).toEqual([1, 2]);
    expect(cards[0]).toMatchObject({imageUrl: 'u', legacyBuildNum: 30});
    expect(cards[1]).toMatchObject({imageUrl: null, legacyBuildNum: null});
  });

  it('칩 필터', () => {
    expect(matchesChip({name: '공학관', college: '공과대학'}, 'college')).toBe(true);
    expect(matchesChip({name: '도서관', college: '본부'}, 'admin')).toBe(true);
    expect(matchesChip({name: '학생회관', college: '본부'}, 'admin')).toBe(false);
    expect(matchesChip({name: '학생회관', college: '본부'}, 'facility')).toBe(true);
    expect(matchesChip({name: '남자기숙사', college: '기숙사'}, 'facility')).toBe(true);
    expect(matchesChip({name: 'x', college: null}, 'college')).toBe(false);
    expect(matchesChip({name: 'x', college: null}, 'all')).toBe(true);
  });

  it('거리 표기', () => {
    expect(formatDistance(79.6)).toBe('80m');
    expect(formatDistance(1250)).toBe('1.3km');
  });
});

import {buildingKind} from '../src/lib/nearbyList';
import {buildSetAzimuthScript, panToAzimuth} from '../src/lib/panorama';

describe('buildingKind', () => {
  it('이름·구분으로 종류를 추정한다', () => {
    expect(buildingKind('도서관', '본부')).toBe('library');
    expect(buildingKind('학생회관', '본부')).toBe('hall');
    expect(buildingKind('남자기숙사', '기숙사')).toBe('dorm');
    expect(buildingKind('대학본부', '본부')).toBe('admin');
    expect(buildingKind('공학관', '공과대학')).toBe('college');
  });
});

describe('buildSetAzimuthScript', () => {
  it('방위각을 pan(-180..180)으로 바꾸고 panToAzimuth 와 왕복이 맞는다', () => {
    for (const az of [0, 90, 180, 270, 359]) {
      const m = /__setPan\((-?[\d.]+)\)/.exec(buildSetAzimuthScript(az));
      expect(m).not.toBeNull();
      const pan = Number(m![1]);
      expect(pan).toBeGreaterThanOrEqual(-180);
      expect(pan).toBeLessThan(180);
      expect(Math.round(panToAzimuth(pan))).toBe(az);
    }
  });
  it('유한하지 않은 값은 무시한다', () => {
    expect(buildSetAzimuthScript(NaN)).toBe('true;');
  });
});
