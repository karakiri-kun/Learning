import type { MathCourseSpec, MathModuleSpec } from '../../../types/course.ts';
import { MP_MODULES_1_TO_4 } from './mpModules1To4.ts';
import { MP_MODULES_5_TO_8 } from './mpModules5To8.ts';

export const MICROPROCESSOR_MODULES: readonly MathModuleSpec[] = [
  ...MP_MODULES_1_TO_4,
  ...MP_MODULES_5_TO_8,
];

export const MICROPROCESSOR_COURSE_SPEC: MathCourseSpec = {
  courseId: 'microprocessor',
  title: 'Microprocessor Systems',
  courseCode: 'EL3012',
  textbook: 'EL3012 ITB (Waskita Adijarto) · ESP32, ATmega328 & FreeRTOS · Ch. 01–13',
  examFocusNote:
    'Built directly from EL3012 lectures and UTS/UAS exams: DDRx/PORTx/PINx register math, BJT/relay/flyback sizing, 12-bit ESP32 ADC & R-2R DAC, 80 MHz timers, UART 8N1 framing, Bilinear filters, Extended FSMs, and FreeRTOS RMS/Mutex.',
  modules: MICROPROCESSOR_MODULES,
};
