import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * 필드명은 FastAPI 스키마(snake_case)를 그대로 유지한다.
 * 모바일이 기존에 FastAPI 를 직접 호출할 때 쓰던 본문 형태와 동일하게 두어,
 * 경로(base URL)만 바뀌고 요청·응답 모델은 변하지 않게 한다.
 */
export class RagSearchRequestDto {
  @ApiProperty({ example: '컴퓨터과학관 어디야?' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  question!: string;
}

export class RagSearchResponseDto {
  @ApiProperty() answer!: string;
  @ApiProperty({ type: [String] }) sources!: string[];
}

export class VisionBuildingRequestDto {
  @ApiProperty({ description: 'JPEG/PNG base64 (data URI 접두사 제외)' })
  @IsString()
  @IsNotEmpty()
  // base64 로 약 6MB. 이 이상은 카메라 프레임이 아니라 오용으로 본다.
  @MaxLength(8_000_000)
  image_base64!: string;
}

export class VisionBuildingResponseDto {
  @ApiProperty() building_hint!: string;
}
