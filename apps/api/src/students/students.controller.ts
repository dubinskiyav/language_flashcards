import { Body, Controller, Get, Patch, UnauthorizedException, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { StudentsService } from './students.service.js';

@ApiTags('students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Профиль текущего студента' })
  @ApiOkResponse({ type: StudentDto, description: 'Профиль' })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
  async me(@CurrentStudent() student: AuthenticatedStudent): Promise<StudentDto> {
    const profile = await this.students.findById(student.studentId);

    if (profile === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    return profile;
  }

  @Patch('me')
  @ApiOperation({ summary: 'Изменить профиль: ник (null очищает)' })
  @ApiOkResponse({ type: StudentDto, description: 'Обновлённый профиль' })
  @ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
  async update(
    @CurrentStudent() student: AuthenticatedStudent,
    @Body() dto: UpdateStudentDto,
  ): Promise<StudentDto> {
    const profile = await this.students.updateProfile(student.studentId, dto.nickname);

    if (profile === null) {
      throw new UnauthorizedException('Студент не найден');
    }

    return profile;
  }
}
