import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FloorsRepository } from './floors.repository';
import { FloorsService } from './floors.service';

describe('FloorsService', () => {
  let service: FloorsService;
  let repo: { buildingExists: jest.Mock; findByBuildingId: jest.Mock };

  beforeEach(async () => {
    repo = {
      buildingExists: jest.fn(),
      findByBuildingId: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [FloorsService, { provide: FloorsRepository, useValue: repo }],
    }).compile();
    service = moduleRef.get(FloorsService);
  });

  it('건물이 없으면 404 "Building not found" — 층 조회를 시도하지 않는다', async () => {
    repo.buildingExists.mockResolvedValue(false);

    await expect(service.findByBuildingId(999999)).rejects.toThrow(
      new NotFoundException('Building not found'),
    );
    expect(repo.findByBuildingId).not.toHaveBeenCalled();
  });

  // 기존 계약: 건물은 있고 층 데이터가 없으면 404 가 아니라 200 + 빈 배열
  it('건물은 있고 층 데이터가 없으면 빈 배열을 돌려준다 (404 아님)', async () => {
    repo.buildingExists.mockResolvedValue(true);
    repo.findByBuildingId.mockResolvedValue([]);

    await expect(service.findByBuildingId(60)).resolves.toEqual([]);
  });

  it('층 데이터가 있으면 그대로 돌려준다', async () => {
    const floors = [
      { id: 4, floor: 3, mapPath: 'TODO' },
      { id: 5, floor: 4, mapPath: 'TODO' },
    ];
    repo.buildingExists.mockResolvedValue(true);
    repo.findByBuildingId.mockResolvedValue(floors);

    await expect(service.findByBuildingId(71)).resolves.toEqual(floors);
  });
});
