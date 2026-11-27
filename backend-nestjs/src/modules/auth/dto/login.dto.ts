import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

/**
 * 기존 Spring 의 AuthRequest(record username, password) 와 동일한 계약.
 * 두 필드를 선택값으로 둔 것은 의도적이다 — 기존 구현은 필드가 없을 때
 * 400 이 아니라 401 "인증 실패" 를 반환했고, 그 동작을 유지한다.
 */
export class LoginDto {
  @ApiProperty({ example: 'mobile', required: false })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({ example: 'mobile123', required: false })
  @IsOptional()
  @IsString()
  password?: string;
}

export class LoginResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;
}
