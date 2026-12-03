import { Module } from '@nestjs/common';

import { LanguageModule } from '../language/language.module.js';
import { StudentController } from './student.controller.js';
import { StudentService } from './student.service.js';

@Module({
  imports: [LanguageModule],
  controllers: [StudentController],
  providers: [StudentService],
  exports: [StudentService],
})
export class StudentModule {}
