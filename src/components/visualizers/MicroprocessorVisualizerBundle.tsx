import { memo } from 'react';
import type { MathProblem, MathVisualizerKind } from '../../types/course';
import { BilinearFsmVisualizer, IoDriverVisualizer } from './MpDriverAndDspVisualizers';
import { ArchBusClockVisualizer, GpioRegisterVisualizer } from './microprocessor/MpGpioAndArchLabs';
import { AdcTimerVisualizer } from './microprocessor/MpAdcTimerLab';
import { RtosAndSerialVisualizer } from './microprocessor/MpRtosSerialLab';
import { MpSocWirelessLab } from './microprocessor/MpSocWirelessLab';

interface MicroprocessorVisualizerBundleProps {
  kind: MathVisualizerKind;
  moduleId?: string;
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  onSendToAnswer?: (value: string) => void;
}

const MicroprocessorVisualizerBundle = memo(function MicroprocessorVisualizerBundle({
  kind,
  moduleId,
  activeProblem,
  onSendToAnswer,
}: MicroprocessorVisualizerBundleProps) {
  const effectiveModuleId = moduleId ?? activeProblem?.moduleId;
  if (kind === 'mp-soc-wireless' || effectiveModuleId === 'mp-m9') {
    return <MpSocWirelessLab onSendToAnswer={onSendToAnswer} />;
  }
  if (effectiveModuleId === 'mp-m3') {
    return <IoDriverVisualizer onSendToAnswer={onSendToAnswer} />;
  }
  if (effectiveModuleId === 'mp-m7') {
    return <BilinearFsmVisualizer onSendToAnswer={onSendToAnswer} />;
  }
  if (kind === 'mp-adc-timer') {
    const defaultMode = effectiveModuleId === 'mp-m5' ? 'timer' : 'adc';
    return <AdcTimerVisualizer key={defaultMode} defaultMode={defaultMode} onSendToAnswer={onSendToAnswer} />;
  }
  if (kind === 'mp-rtos-fsm') {
    const defaultMode = effectiveModuleId === 'mp-m6' ? 'serial' : 'rtos';
    return <RtosAndSerialVisualizer key={defaultMode} defaultMode={defaultMode} onSendToAnswer={onSendToAnswer} />;
  }
  if (effectiveModuleId === 'mp-m1') {
    return <ArchBusClockVisualizer onSendToAnswer={onSendToAnswer} />;
  }
  return <GpioRegisterVisualizer onSendToAnswer={onSendToAnswer} />;
});

export default MicroprocessorVisualizerBundle;
