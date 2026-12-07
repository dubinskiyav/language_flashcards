import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';

import { EmailVerificationService } from '../email-verification/email-verification.service.js';
import { mapStudentRow } from '../student/student.mapper.js';
import { StudentService } from '../student/student.service.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly student: StudentService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  /**
   * Регистрация сразу выдаёт сессию (пользователь может работать), но email
   * остаётся неподтверждённым — клиент показывает баннер и предлагает ссылку.
   * @throws ConflictException если логин или email заняты
   */
  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const passwordHash = await this.passwords.hash(dto.password);
    const student = await this.student.create({
      login: dto.login,
      email: dto.email,
      passwordHash,
      nickname: dto.nickname ?? null,
      sourceLanguageCode: dto.sourceLanguageCode ?? 'ru',
      targetLanguageCode: dto.targetLanguageCode ?? 'en',
      uiLocale: dto.uiLocale ?? 'ru',
    });
    const tokens = await this.tokens.issueTokenPair({
      studentId: student.id,
      login: student.login,
    });

    try {
      await this.emailVerification.sendToStudent(student.id);
    } catch (error) {
      // Аккаунт уже создан: сбой почты не должен ломать регистрацию,
      // письмо можно запросить повторно из профиля.
      this.logger.error(
        `Не удалось отправить письмо подтверждения на ${student.email}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    return { student, tokens };
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    // В одном поле принимается и логин, и email. Логин по правилам регистрации
    // состоит только из латиницы, цифр, «_ . -», поэтому «@» однозначно
    // означает email. Логин регистрозависимый, email — нет.
    const row = dto.login.includes('@')
      ? await this.student.findByEmailWithPassword(dto.login)
      : await this.student.findByLogin(dto.login);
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
    const { studentId, tokens } = await this.tokens.exchangeRefreshToken(dto.refreshToken);
    const student = await this.student.findById(studentId);

    if (student === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    return { student, tokens };
  }

  async logout(dto: RefreshTokenDto): Promise<void> {
    await this.tokens.revokeRefreshToken(dto.refreshToken);
  }

  /**
   * Смена пароля: все прежние refresh-токены отзываются, клиенту выдаётся новая пара.
   * @throws BadRequestException если новый пароль совпадает с текущим
   */
  async changePassword(studentId: string, dto: ChangePasswordDto): Promise<AuthResponseDto> {
    const profile = await this.student.findById(studentId);
    const passwordHash = await this.student.findPasswordHashById(studentId);

    if (profile === null || passwordHash === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    // 400, а не 401: клиент не должен принимать это за истёкшую сессию.
    if (await this.passwords.verify(passwordHash, dto.newPassword)) {
      throw new BadRequestException('Новый пароль совпадает с текущим');
    }

    const newPasswordHash = await this.passwords.hash(dto.newPassword);
    const updated = await this.student.updatePasswordHash(studentId, newPasswordHash);

    if (!updated) {
      throw new UnauthorizedException('Студент не найден');
    }

    await this.tokens.revokeAllForStudent(studentId);
    const tokens = await this.tokens.issueTokenPair({
      studentId: profile.id,
      login: profile.login,
    });

    return { student: profile, tokens };
  }
}
