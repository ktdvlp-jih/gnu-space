import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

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
