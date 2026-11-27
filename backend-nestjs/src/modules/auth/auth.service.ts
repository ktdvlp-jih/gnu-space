import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compareSync } from 'bcryptjs';
import { appConfigFrom } from '../../config/configuration';
import { LoginDto, LoginResponseDto } from './dto/login.dto';

const DEV_USERNAME = 'mobile';
const DEV_PASSWORD = 'mobile123';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  login(dto: LoginDto): LoginResponseDto {
    const { mobileUsername, mobilePasswordHash } = appConfigFrom(this.config).auth;

    const authenticated =
      mobilePasswordHash.trim().length === 0
        ? dto.username === DEV_USERNAME && dto.password === DEV_PASSWORD
        : dto.username === mobileUsername &&
          typeof dto.password === 'string' &&
          compareSync(dto.password, mobilePasswordHash);

    if (!authenticated) {
      throw new UnauthorizedException('인증 실패');
    }

    return {
      accessToken: this.jwtService.sign({ sub: dto.username }),
      tokenType: 'Bearer',
    };
  }

  verify(token: string): string {
    return this.jwtService.verify<{ sub: string }>(token).sub;
  }
}
