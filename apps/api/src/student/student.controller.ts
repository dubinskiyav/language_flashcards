import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { toResendResponse } from '../email-verification/email-verification.resend.js';
import { EmailVerificationService } from '../email-verification/email-verification.service.js';
import { CurrentStudent } from '../security/current-student.decorator.js';
import type { AuthenticatedStudent } from '../security/authenticated-request.js';
import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { RateLimit } from '../security/rate-limit.decorator.js';
import { RateLimitGuard } from '../security/rate-limit.guard.js';
import { StudentDto } from './dto/student.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { StudentService } from './student.service.js';

const MINUTE_MS = 60_000;

@ApiTags('students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('students')
export class StudentController {
  private readonly logger = new Logger(StudentController.name);

  constructor(
    private readonly student: StudentService,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Профиль текущего студента' })
  @ApiOkResponse({ type: StudentDto, description: 'Профиль' })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
  async me(@CurrentStudent() student: AuthenticatedStudent): Promise<StudentDto> {
    const profile = await this.student.findById(student.studentId);

    if (profile === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    return profile;
  }

  @Patch('me')
  @UseGuards(RateLimitGuard)
  // Смена email рассылает письма: ограничиваем, чтобы профиль нельзя было
  // использовать для рассылки по чужим адресам.
  @RateLimit({ windowMs: 10 * MINUTE_MS, max: 10 })
  @ApiOperation({ summary: 'Изменить профиль: email и/или ник (null очищает ник)' })
  @ApiOkResponse({
    type: StudentDto,
    description: 'Обновлённый профиль; при смене email — неподтверждённый адрес',
  })
  @ApiConflictResponse({ description: 'Email уже занят' })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
  async update(
    @CurrentStudent() student: AuthenticatedStudent,
    @Body() dto: UpdateStudentDto,
  ): Promise<StudentDto> {
    const profile = await this.student.updateProfile(student.studentId, dto);

    if (profile === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    // Новый адрес надо подтвердить: письмо уходит автоматически, сбой почты
    // не должен ломать сохранение профиля (ссылку можно запросить из профиля).
    if (dto.email !== undefined && profile.emailVerifiedAt === null) {
      try {
        await this.emailVerification.sendToStudent(profile.id);
      } catch (error) {
        this.logger.error(
          `Не удалось отправить письмо подтверждения на ${profile.email}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    return profile;
  }

  @Post('me/email-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 10 * MINUTE_MS, max: 5 })
  @ApiOperation({ summary: 'Отправить письмо подтверждения на текущий email' })
  @ApiAcceptedResponse({ description: 'Письмо отправлено (или адрес уже подтверждён)' })
  @ApiTooManyRequestsResponse({ description: 'Письмо уже отправлено, нужно подождать' })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
  async resendVerification(
    @CurrentStudent() student: AuthenticatedStudent,
  ): Promise<{ status: 'ok' }> {
    const outcome = await this.emailVerification.sendToStudent(student.studentId);

    return toResendResponse(outcome);
  }
}
