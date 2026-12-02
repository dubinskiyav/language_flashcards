import { Body, Controller, Get, Patch, UnauthorizedException, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentStudent } from '../security/current-student.decorator.js';
import type { AuthenticatedStudent } from '../security/authenticated-request.js';
import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { StudentDto } from './dto/student.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { StudentService } from './student.service.js';

@ApiTags('students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('students')
export class StudentController {
  constructor(private readonly student: StudentService) {}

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
  @ApiOperation({ summary: 'Изменить профиль: email и/или ник (null очищает ник)' })
  @ApiOkResponse({ type: StudentDto, description: 'Обновлённый профиль' })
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

    return profile;
  }
}
