import type { MathCourseSpec, MathModuleSpec } from '../../../types/course.ts';
import { balanceMathCourseChoices } from '../../../utils/choiceBalance.ts';
import { MP_MODULES_1_TO_4 } from './mpModules1To4.ts';
import { MP_MODULES_5_TO_8 } from './mpModules5To8.ts';
import { MP_MODULE_9 } from './mpModule9.ts';

export const MICROPROCESSOR_MODULES: readonly MathModuleSpec[] = balanceMathCourseChoices(
  [
    ...MP_MODULES_1_TO_4,
    ...MP_MODULES_5_TO_8,
    MP_MODULE_9,
  ],
  'microprocessor'
);

export const MICROPROCESSOR_COURSE_SPEC: MathCourseSpec = {
  courseId: 'microprocessor',
  title: 'Microprocessor Systems',
  courseCode: 'EL3012',
  textbook: 'EL3012 ITB (Waskita Adijarto) · ESP32 SoC, ATmega328, Wireless & FreeRTOS · Ch. 01–13',
  examFocusNote:
    'Built directly from EL3012 lectures, UTS/UAS exams & concept/implementation blueprint: ESP32 Dual-Core/ULP, DDRx/PORTx/PINx, 10 V divider & BJT/flyback sizing, 12-bit ADC attenuation & R-2R DAC, 80 MHz timers/EXTI/PCNT, UART/SPI/I²C/RS-485, Bilinear/C FSM, FreeRTOS & Wi-Fi/BLE IoT.',
  modules: MICROPROCESSOR_MODULES,
};
