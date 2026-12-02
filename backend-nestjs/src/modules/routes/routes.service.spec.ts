import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { RoutesRepository } from './routes.repository';
import { RoutesService, WALK_SPEED_MPS } from './routes.service';

/** 실제 캠퍼스 보행로 파일을 쓰고 DB 만 대체한다 */
const library = { id: 2, name: '도서관', latitude: 35.153267, longitude: 128.099472 };
const service = (destination: typeof library | null) =>
  new RoutesService({
    findDestination: jest.fn().mockResolvedValue(destination),
  } as unknown as RoutesRepository);

describe('RoutesService', () => {
  const from = { fromLat: 35.1532, fromLon: 128.0986, toBuildingId: 2 };

  it('캠퍼스 중심에서 도서관까지 직선거리 이상의 경로를 만든다', async () => {
    const r = await service(library).findToBuilding(from);
    expect(r.destination).toEqual({ id: 2, name: '도서관' });
    expect(r.distanceMeters).toBeGreaterThanOrEqual(79);
    expect(r.distanceMeters).toBeLessThan(500);
    expect(r.durationSeconds).toBeCloseTo(r.distanceMeters / WALK_SPEED_MPS, -1);
    expect(r.points.length).toBeGreaterThan(1);
    expect(r.attribution).toContain('OpenStreetMap');
  });

  it('건물이 없으면 404', async () => {
    await expect(service(null).findToBuilding(from)).rejects.toThrow(NotFoundException);
  });

  it('캠퍼스에서 먼 출발지는 422', async () => {
    await expect(
      service(library).findToBuilding({ ...from, fromLat: 37.5666, fromLon: 126.9784 }),
    ).rejects.toThrow(UnprocessableEntityException);
  });
});
