import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, Max, Min } from 'class-validator';

export class RouteQueryDto {
  @ApiProperty({ example: 35.1532, minimum: -90, maximum: 90 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  fromLat!: number;

  @ApiProperty({ example: 128.0986, minimum: -180, maximum: 180 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  fromLon!: number;

  @ApiProperty({ example: 2, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  toBuildingId!: number;
}

export class RoutePointDto {
  @ApiProperty() latitude!: number;
  @ApiProperty() longitude!: number;
}

export class RouteDestinationDto {
  @ApiProperty() id!: number;
  @ApiProperty() name!: string;
}

export class RouteDto {
  @ApiProperty({ type: RouteDestinationDto }) destination!: RouteDestinationDto;
  @ApiProperty({ description: '접근 구간을 포함한 전체 거리(m, 정수)' }) distanceMeters!: number;
  @ApiProperty({ description: '예상 도보 시간(초). 초속 1.2m 가정' }) durationSeconds!: number;
  @ApiProperty({ description: '경로에 계단이 있는가' }) includesSteps!: boolean;
  @ApiProperty({ description: '출발 좌표에서 보행로까지(m)' }) startAccessMeters!: number;
  @ApiProperty({ description: '보행로에서 건물 좌표까지(m)' }) endAccessMeters!: number;
  @ApiProperty({ type: [RoutePointDto], description: '출발 → 목적지 순서의 좌표' }) points!: RoutePointDto[];
  @ApiProperty({ description: '지도 데이터 출처(화면 표기 의무)' }) attribution!: string;
}
