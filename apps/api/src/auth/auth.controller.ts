import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { toResendResponse } from '../email-verification/email-verification.resend.js';
import { EmailVerificationService } from '../email-verification/email-verification.service.js';
import type { AuthenticatedStudent } from '../security/authenticated-request.js';
import { CurrentStudent } from '../security/current-student.decorator.js';
import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { RateLimit } from '../security/rate-limit.decorator.js';
import { RateLimitGuard } from '../security/rate-limit.guard.js';
import { AuthService } from './auth.service.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';

const MINUTE_MS = 60_000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  @Post('register')
  @UseGuards(RateLimitGuard)
  // Пять регистраций за 10 минут с одного IP: массовое создание аккаунтов
  // упирается в этот лимит задолго до того, как забьёт базу.
  @RateLimit({ windowMs: 10 * MINUTE_MS, max: 5 })
  @ApiOperation({ summary: 'Регистрация; выдаёт пару токенов и письмо подтверждения email' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'Студент создан' })
  @ApiConflictResponse({ description: 'Логин или email уже заняты' })
  @ApiTooManyRequestsResponse({ description: 'Слишком много регистраций с одного IP' })
  register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  // 10 попыток в минуту с IP: перебор пароля становится невыгодным.
  @RateLimit({ windowMs: MINUTE_MS, max: 10 })
  @ApiOperation({ summary: 'Вход по логину или email и паролю' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Неверный логин или пароль' })
  @ApiTooManyRequestsResponse({ description: 'Слишком много попыток входа' })
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.auth.login(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 10 * MINUTE_MS, max: 20 })
  @ApiOperation({ summary: 'Подтвердить email по токену из письма (одноразовая ссылка)' })
  @ApiNoContentResponse({ description: 'Email подтверждён' })
  @ApiBadRequestResponse({ description: 'Ссылка недействительна, истекла или уже использована' })
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<void> {
    await this.emailVerification.verify(dto.token);
  }

  @Post('verify-email/resend')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(RateLimitGuard)
  // Лимиты по IP и по адресу: нельзя заваливать чужой ящик письмами.
  @RateLimit({ windowMs: 10 * MINUTE_MS, max: 5, byEmail: true })
  @ApiOperation({ summary: 'Отправить письмо подтверждения повторно' })
  @ApiAcceptedResponse({ description: 'Запрос принят (адрес может быть незарегистрирован)' })
  @ApiTooManyRequestsResponse({ description: 'Письмо уже отправлено, нужно подождать' })
  async resendVerification(@Body() dto: ResendVerificationDto): Promise<{ status: 'ok' }> {
    const outcome = await this.emailVerification.sendToAddress(dto.email);

    return toResendResponse(outcome);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Новый access-токен по refresh-токену (токен не меняется, срок продлевается)' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Refresh-токен неизвестен, отозван (выход/смена пароля) или истёк' })
  refresh(@Body() dto: RefreshTokenDto): Promise<AuthResponseDto> {
    return this.auth.refresh(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Отзыв refresh-токена (идемпотентно)' })
  @ApiNoContentResponse({ description: 'Токен отозван или уже был недействителен' })
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.logout(dto);
  }

  @Patch('password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Смена пароля; прочие сессии отзываются, выдаётся новая пара' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Пароль изменён' })
  @ApiBadRequestResponse({ description: 'Новый пароль совпадает с текущим' })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
  changePassword(
    @CurrentStudent() student: AuthenticatedStudent,
    @Body() dto: ChangePasswordDto,
  ): Promise<AuthResponseDto> {
    return this.auth.changePassword(student.studentId, dto);
  }
}
