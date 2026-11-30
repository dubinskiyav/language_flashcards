import { Injectable, UnauthorizedException } from '@nestjs/common';

import { mapStudentRow } from '../student/student.mapper.js';
import { StudentService } from '../student/student.service.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly student: StudentService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
  ) {}

  /** @throws ConflictException если логин занят */
  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const passwordHash = await this.passwords.hash(dto.password);
    const student = await this.student.create({
      login: dto.login,
      passwordHash,
      nickname: dto.nickname ?? null,
    });
    const tokens = await this.tokens.issueTokenPair({
      studentId: student.id,
      login: student.login,
    });

    return { student, tokens };
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const row = await this.student.findByLogin(dto.login);
    // Для несуществующего логина проверяется хэш-заглушка: время ответа
    // не должно выдавать, зарегистрирован ли пользователь.
    const passwordOk = await this.passwords.verify(
      row?.student_password_hash ?? this.passwords.dummyHash,
      dto.password,
    );

    if (row === null || !passwordOk) {
      throw new UnauthorizedException('Неверный логин или пароль');
    }

    const student = mapStudentRow(row);
    const tokens = await this.tokens.issueTokenPair({
      studentId: student.id,
      login: student.login,
    });

    return { student, tokens };
  }

  async refresh(dto: RefreshTokenDto): Promise<AuthResponseDto> {
    const { studentId, tokens } = await this.tokens.rotateRefreshToken(dto.refreshToken);
    const student = await this.student.findById(studentId);

    if (student === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    return { student, tokens };
  }

  async logout(dto: RefreshTokenDto): Promise<void> {
    await this.tokens.revokeRefreshToken(dto.refreshToken);
  }
}
