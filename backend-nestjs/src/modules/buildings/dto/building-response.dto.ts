import { ApiProperty } from '@nestjs/swagger';

/** 기존 Spring BuildingSummaryResponse 와 필드·순서 동일 */
export class BuildingSummaryDto {
  @ApiProperty() id!: number;
  @ApiProperty() legacyBuildNum!: number;
  @ApiProperty() name!: string;
  @ApiProperty() latitude!: number;
  @ApiProperty() longitude!: number;
  @ApiProperty({ nullable: true }) college!: string | null;
  @ApiProperty() wifi!: boolean;
  @ApiProperty({ nullable: true }) imageUrl!: string | null;
}

/** 기존 Spring DepartmentResponse */
export class DepartmentDto {
  @ApiProperty() id!: number;
  @ApiProperty() deptName!: string;
  @ApiProperty({ nullable: true }) roomNumber!: number | null;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty({ nullable: true }) webPage!: string | null;
}

/** 기존 Spring BuildingDetailResponse */
export class BuildingDetailDto extends BuildingSummaryDto {
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty({ type: [DepartmentDto] }) departments!: DepartmentDto[];
}

/** 기존 Spring NearbyBuildingResponse */
export class NearbyBuildingDto {
  @ApiProperty() id!: number;
  @ApiProperty() name!: string;
  @ApiProperty() latitude!: number;
  @ApiProperty() longitude!: number;
  @ApiProperty({ nullable: true }) college!: string | null;
  @ApiProperty() distanceMeters!: number;
}

/**
 * 신규(0001): 좌표를 외곽(footprint)에 포함하는 건물. NearbyBuildingDto 와 같은 필드 + 외곽 출처.
 * footprintSource 가 'approx-buffer-20m' 이면 점 주변 20m 근사 외곽이다(실제 도면이 아님).
 */
export class ContainingBuildingDto extends NearbyBuildingDto {
  @ApiProperty({ nullable: true }) footprintSource!: string | null;
}

/**
 * 신규(0002): 층별 도식. layout 은 스키마 v1 JSON(rooms[] 등)이며 서버는 내용을 검증하지 않고 그대로 전달한다.
 * 도식의 방 위치·크기는 실제 배치가 아닐 수 있다(layout.note / rooms[].source·confidence 참고).
 */
export class FloorPlanDto {
  @ApiProperty() floor!: number;
  @ApiProperty() source!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) layout!: Record<string, unknown>;
}

/** 기존 Spring FloorMapResponse */
export class FloorMapDto {
  @ApiProperty() id!: number;
  @ApiProperty() floor!: number;
  @ApiProperty({ nullable: true }) mapPath!: string | null;
}
