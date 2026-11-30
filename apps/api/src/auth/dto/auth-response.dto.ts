import { ApiProperty } from '@nestjs/swagger';

import { StudentDto } from '../../students/dto/student.dto.js';
import { AuthTokensDto } from './auth-tokens.dto.js';

/** Ответ register / login / refresh. */
export class AuthResponseDto {
  @ApiProperty({ type: StudentDto })
  student!: StudentDto;

  @ApiProperty({ type: AuthTokensDto })
  tokens!: AuthTokensDto;
}
