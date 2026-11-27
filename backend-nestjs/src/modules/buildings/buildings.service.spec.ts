import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BuildingsRepository } from './buildings.repository';
import { BuildingsService } from './buildings.service';
import { BuildingSummaryDto } from './dto/building-response.dto';

const ALL: BuildingSummaryDto[] = [
  {
    id: 59, legacyBuildNum: 1, name: '대학본부', latitude: 35.1, longitude: 128.1,
    college: '본부', wifi: false, imageUrl: null,
  },
];
const SEARCHED: BuildingSummaryDto[] = [
  {
    id: 71, legacyBuildNum: 30, name: '컴퓨터과학관', latitude: 35.15, longitude: 128.09,
    college: '자연과학대학', wifi: false, imageUrl: null,
  },
];

describe('BuildingsService', () => {
  let service: BuildingsService;
  let repo: {
    findAll: jest.Mock;
    search: jest.Mock;
    findDetailById: jest.Mock;
  };

  beforeEach(async () => {
    repo = {
      findAll: jest.fn().mockResolvedValue(ALL),
      search: jest.fn().mockResolvedValue(SEARCHED),
      findDetailById: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        BuildingsService,
        { provide: BuildingsRepository, useValue: repo },
      ],
    }).compile();
    service = moduleRef.get(BuildingsService);
  });

  describe('search — 빈 검색어 폴백 (기존 계약의 핵심 분기)', () => {
    // 기존 Spring BuildingService.search 는 빈 검색어에 findAll() 로 폴백한다.
    // 이때 정렬이 name ASC 가 아니라 id ASC 로 바뀐다 (베이스라인 search_blank).
    it.each(['', '   ', '\t'])(
      '검색어가 비어있으면(%j) search 가 아니라 findAll 을 호출한다',
      async (query) => {
        await expect(service.search(query)).resolves.toEqual(ALL);

        expect(repo.findAll).toHaveBeenCalledTimes(1);
        expect(repo.search).not.toHaveBeenCalled();
      },
    );

    it('검색어가 있으면 search 를 호출한다', async () => {
      await expect(service.search('30')).resolves.toEqual(SEARCHED);

      expect(repo.search).toHaveBeenCalledWith('30');
      expect(repo.findAll).not.toHaveBeenCalled();
    });

    it('앞뒤 공백이 있어도 원본 검색어를 그대로 리포지토리에 넘긴다', async () => {
      await service.search('  도서관  ');

      // trim 은 리포지토리의 LIKE 패턴 생성에서 수행한다 (기존 QueryDSL 과 동일)
      expect(repo.search).toHaveBeenCalledWith('  도서관  ');
    });
  });

  describe('findById', () => {
    it('없는 건물이면 404 "Building not found"', async () => {
      repo.findDetailById.mockResolvedValue(null);

      await expect(service.findById(999999)).rejects.toThrow(
        new NotFoundException('Building not found'),
      );
    });

    it('있으면 상세를 돌려준다', async () => {
      const detail = { ...ALL[0], description: null, departments: [] };
      repo.findDetailById.mockResolvedValue(detail);

      await expect(service.findById(59)).resolves.toEqual(detail);
    });
  });

  describe('findAll', () => {
    it('리포지토리 결과를 그대로 전달한다', async () => {
      await expect(service.findAll()).resolves.toEqual(ALL);
    });
  });
});
