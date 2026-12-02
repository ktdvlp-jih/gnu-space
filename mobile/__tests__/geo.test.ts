import {haversineMeters, nearbyFromBuildings} from '../src/lib/geo';
import type {BuildingSummary} from '../src/types/building';

const b = (id: number, lat: number, lon: number): BuildingSummary => ({
  id, legacyBuildNum: id, name: `B${id}`, latitude: lat, longitude: lon, college: null, wifi: false, imageUrl: null,
});

describe('haversineMeters', () => {
  it('위도 0.001° ≈ 111m, 같은 점은 0', () => {
    expect(haversineMeters(35, 128, 35, 128)).toBe(0);
    expect(haversineMeters(35, 128, 35.001, 128)).toBeGreaterThan(110);
    expect(haversineMeters(35, 128, 35.001, 128)).toBeLessThan(112);
  });
  it('35°N 에서 경도 0.001° ≈ 91m(cos 보정)', () => {
    const d = haversineMeters(35, 128, 35, 128.001);
    expect(d).toBeGreaterThan(90);
    expect(d).toBeLessThan(92);
  });
});

describe('nearbyFromBuildings', () => {
  const list = [b(1, 35.1532, 128.0986), b(2, 35.1542, 128.0986), b(3, 35.16, 128.11)];
  it('반경 안 건물만 가까운 순으로', () => {
    const r = nearbyFromBuildings(list, {latitude: 35.1532, longitude: 128.0986}, 200);
    expect(r.map(x => x.id)).toEqual([1, 2]);
    expect(r[0].distanceMeters).toBe(0);
  });
  it('위치가 움직이면 거리가 즉시 달라진다(서버 재조회 없이)', () => {
    const before = nearbyFromBuildings(list, {latitude: 35.1532, longitude: 128.0986}, 500).find(x => x.id === 2)!;
    const after = nearbyFromBuildings(list, {latitude: 35.1541, longitude: 128.0986}, 500).find(x => x.id === 2)!;
    expect(after.distanceMeters).toBeLessThan(before.distanceMeters - 90);
  });
  it('위치·목록이 없으면 빈 배열', () => {
    expect(nearbyFromBuildings(undefined, {latitude: 1, longitude: 1}, 100)).toEqual([]);
    expect(nearbyFromBuildings(list, null, 100)).toEqual([]);
  });
});
