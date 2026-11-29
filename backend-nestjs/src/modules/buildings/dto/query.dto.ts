import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class SearchQueryDto {
  @ApiProperty({ description: '건물명 또는 별칭(예: 30동)', example: '도서관' })
  @IsString()
  q!: string;
}

export class NearbyQueryDto {
  @ApiProperty({ example: 35.1545 })
  @Type(() => Number)
  @IsNumber()
  lat!: number;

  @ApiProperty({ example: 128.0985 })
  @Type(() => Number)
  @IsNumber()
  lon!: number;

  // 기존 Spring @RequestParam(defaultValue = "200") 와 동일. 상한은 기존에도 없었다.
  @ApiPropertyOptional({ default: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  radius: number = 200;
}

/**
 * 신규 엔드포인트용. 기존 NearbyQueryDto 는 Spring 계약 동등성을 위해 범위 검증이 없지만,
 * 신규 API 는 좌표 범위를 검증한다(postgis-query 스킬: 위도/경도 범위 검증).
 */
export class ContainingQueryDto {
  @ApiProperty({ example: 35.1545, minimum: -90, maximum: 90 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @ApiProperty({ example: 128.0985, minimum: -180, maximum: 180 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lon!: number;
}
