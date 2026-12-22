import type { ModuleConceptSequence } from '../../../components/math/conceptEngine/types';

export const IEEE_M1_ASSEMBLY_SEQUENCE: ModuleConceptSequence = {
  moduleId: 'ieee-m1',
  shortLabel: 'Put It Together',
  headline: 'Assemble a Real Float From Every Piece You Built',
  subtitle:
    'Connect Sign, Binary & Fractions, Normalization, and Centered Bias in order to pack real numbers straight into colored bit chambers.',
  stages: [
    {
      id: 'ieee-m1-assemble-float',
      shortLabel: 'Assemble',
      headline: 'Pack Each Piece Into the Colored Float Chambers',
      subtitle:
        'Lock one step at a time and watch the Sign, Exponent, and Fraction chambers light up below with the exact bits.',
      visual: {
        kind: 'assembly-pipeline',
        promptLabel: 'Choose a target:',
        presets: [
          {
            id: 'neg-six-five',
            label: '−6.5 (32-bit)',
            inputLabel: '−6.5',
            goalSummary: 'Pack −6.5 into 1 Sign, 8 Exponent, and 23 Fraction switches (binary32).',
            finalArtifactLabel: 'Live Assembled 32-Bit Row · 0xC0D00000',
            formalFormula: '(−1)¹ × 2^(129−127) × (1 + 1/2 + 1/8) = −1 × 4 × 1.625 = −6.5',
            steps: [
              {
                id: 'sign',
                stepLabel: '1. Sign',
                sourceCallback: 'From: Bit Boxes',
                prompt: 'Which value goes in the single Sign box for −6.5?',
                choices: [
                  { id: '0', label: 's = 0 (+)', isCorrect: false, feedback: '0 marks a positive number. −6.5 is negative, so we flip the sign box ON.' },
                  { id: '1', label: 's = 1 (−)', isCorrect: true, feedback: 'Sign box locked to 1 for negative.' },
                ],
                outputChip: 's = 1 (−)',
                tone: 'rose',
              },
              {
                id: 'bin',
                stepLabel: '2. Whole + Fraction',
                sourceCallback: 'From: Bits & Fractions',
                prompt: 'Write the size 6.5 (4 + 2 + ½) in plain binary.',
                choices: [
                  { id: '101-1', label: '101.1₂', isCorrect: false, feedback: '101.1₂ is 4 + 1 + 0.5 = 5.5. We need 4 + 2 + 0.5.' },
                  { id: '110-1', label: '110.1₂', isCorrect: true, feedback: '4 + 2 + 0.5 = 6.5 → 110.1₂.' },
                  { id: '110-01', label: '110.01₂', isCorrect: false, feedback: '0.01₂ is ¼ (0.25), giving 6.25 instead of 6.5.' },
                ],
                outputChip: '110.1₂',
                tone: 'sky',
              },
              {
                id: 'norm',
                stepLabel: '3. Normalize',
                sourceCallback: 'From: Normalize',
                prompt: 'Slide the dot left 2 spots on 110.1₂ and drop the free leading 1.',
                choices: [
                  { id: 'e1', label: '11.01₂ × 2¹', isCorrect: false, feedback: 'Still two digits left of the dot. Slide one more step left.' },
                  { id: 'e2', label: '1.101₂ × 2² → f = 101000…, e = +2', isCorrect: true, feedback: 'Leading 1. is free, leaving f = 101000… and zoom e = +2.' },
                  { id: 'e3', label: '0.1101₂ × 2³', isCorrect: false, feedback: 'Normal numbers keep one nonzero digit (1) left of the dot.' },
                ],
                outputChip: 'f = 101000…, e = +2',
                tone: 'emerald',
              },
              {
                id: 'bias',
                stepLabel: '4. Centered Bias',
                sourceCallback: 'From: Normal & Bias',
                prompt: 'In 32-bit float (bias B = 127), what unsigned Exponent E stores e = +2?',
                choices: [
                  { id: '125', label: 'E = 125 (01111101)', isCorrect: false, feedback: '125 is 127 − 2, which encodes e = −2. Add +2 instead.' },
                  { id: '127', label: 'E = 127 (01111111)', isCorrect: false, feedback: '127 is the center point for e = 0.' },
                  { id: '129', label: 'E = 129 (10000001)', isCorrect: true, feedback: 'E = 2 + 127 = 129 = 10000001₂.' },
                ],
                outputChip: 'E = 129 (10000001₂)',
                tone: 'amber',
              },
            ],
            finalChambers: [
              { label: 'Sign', value: '1', tone: 'rose', stepId: 'sign' },
              { label: 'Exponent', value: '10000001 (129)', tone: 'amber', stepId: 'bias' },
              { label: 'Fraction', value: '101000… (0.625)', tone: 'emerald', stepId: 'norm' },
            ],
          },
          {
            id: 'tiny-0375',
            label: '0.375 (32-bit tiny)',
            inputLabel: '0.375',
            goalSummary: 'Pack 0.375 (¼ + ⅛) to see a negative true exponent stay positive inside E.',
            finalArtifactLabel: 'Live Assembled 32-Bit Row · 0x3EC00000',
            formalFormula: '(−1)⁰ × 2^(125−127) × (1 + 1/2) = 1 × ¼ × 1.5 = 0.375',
            steps: [
              {
                id: 'sign',
                stepLabel: '1. Sign',
                sourceCallback: 'From: Bit Boxes',
                prompt: 'Which Sign bit marks positive 0.375?',
                choices: [
                  { id: '0', label: 's = 0 (+)', isCorrect: true, feedback: 'Positive numbers always keep Sign = 0.' },
                  { id: '1', label: 's = 1 (−)', isCorrect: false, feedback: '1 would make −0.375.' },
                ],
                outputChip: 's = 0 (+)',
                tone: 'rose',
              },
              {
                id: 'bin',
                stepLabel: '2. Binary Fraction',
                sourceCallback: 'From: Bits & Fractions',
                prompt: 'Write 0.375 (¼ + ⅛) in binary.',
                choices: [
                  { id: '011', label: '0.011₂', isCorrect: true, feedback: '0×½ + 1×¼ + 1×⅛ = 0.375.' },
                  { id: '11', label: '0.11₂', isCorrect: false, feedback: '0.11₂ is ½ + ¼ = 0.75, twice as large.' },
                ],
                outputChip: '0.011₂',
                tone: 'sky',
              },
              {
                id: 'norm',
                stepLabel: '3. Normalize',
                sourceCallback: 'From: Normalize',
                prompt: 'Slide the dot right 2 spots on 0.011₂ so a single 1 sits left of the dot.',
                choices: [
                  { id: 'm1', label: '1.1₂ × 2⁻¹', isCorrect: false, feedback: 'Moving right 1 spot gives 0.11₂ — still starts with 0.' },
                  { id: 'm2', label: '1.1₂ × 2⁻² → f = 100000…, e = −2', isCorrect: true, feedback: 'Hidden 1. dropped leaves f = 100000… (0.5) with e = −2.' },
                ],
                outputChip: 'f = 100000…, e = −2',
                tone: 'emerald',
              },
              {
                id: 'bias',
                stepLabel: '4. Centered Bias',
                sourceCallback: 'From: Normal & Bias',
                prompt: 'Store negative e = −2 using the 32-bit bias B = 127.',
                choices: [
                  { id: '125', label: 'E = 125 (01111101)', isCorrect: true, feedback: 'E = −2 + 127 = 125 = 01111101₂ — no minus sign needed!' },
                  { id: '129', label: 'E = 129 (10000001)', isCorrect: false, feedback: '129 encodes e = +2 (which scales up by 4× instead of down by ¼).' },
                ],
                outputChip: 'E = 125 (01111101₂)',
                tone: 'amber',
              },
            ],
            finalChambers: [
              { label: 'Sign', value: '0', tone: 'rose', stepId: 'sign' },
              { label: 'Exponent', value: '01111101 (125)', tone: 'amber', stepId: 'bias' },
              { label: 'Fraction', value: '100000… (0.5)', tone: 'emerald', stepId: 'norm' },
            ],
          },
          {
            id: 'max-f16',
            label: '65,504 (16-bit Max)',
            inputLabel: '65,504',
            goalSummary: 'Build the largest normal 16-bit float by filling every normal switch to its ceiling.',
            finalArtifactLabel: 'Live Assembled 16-Bit Row · 0x7BFF',
            formalFormula: '(2 − 2⁻¹⁰) × 2^(30−15) = (2047/1024) × 2¹⁵ = 65,504',
            steps: [
              {
                id: 'widths',
                stepLabel: '1. Format Widths',
                sourceCallback: 'From: Bit Boxes',
                prompt: 'How are the 16 switches divided between Exponent (w) and Fraction (t)?',
                choices: [
                  { id: '5-10', label: 'w = 5, t = 10', isCorrect: true, feedback: '1 Sign + 5 Exponent + 10 Fraction = 16 bits.' },
                  { id: '8-23', label: 'w = 8, t = 23', isCorrect: false, feedback: '8 and 23 belong to 32-bit float (binary32).' },
                ],
                outputChip: 'w = 5, t = 10',
                tone: 'sky',
              },
              {
                id: 'bias',
                stepLabel: '2. Centered Bias',
                sourceCallback: 'From: Normal & Bias',
                prompt: 'With w = 5 Exponent boxes (0 to 31), what is the centered bias B?',
                choices: [
                  { id: '15', label: 'B = 15', isCorrect: true, feedback: 'Half of 32 minus 1 puts zero right at B = 15.' },
                  { id: '16', label: 'B = 16', isCorrect: false, feedback: '16 is off by 1; centered bias is 2^(w−1) − 1 = 15.' },
                ],
                outputChip: 'B = 15',
                tone: 'amber',
              },
              {
                id: 'max-exp',
                stepLabel: '3. Max Normal Exponent',
                sourceCallback: 'From: Normal vs. Reserved',
                prompt: 'Since E = 31 (11111₂) is reserved for infinity, what is the biggest normal E?',
                choices: [
                  { id: '30', label: 'E = 30 (e = +15)', isCorrect: true, feedback: '30 − 15 = +15, giving a zoom factor of 2¹⁵ = 32,768.' },
                  { id: '31', label: 'E = 31 (e = +16)', isCorrect: false, feedback: 'All-1s (31) is reserved for infinity/NaN, never normal numbers.' },
                ],
                outputChip: 'E = 30 (e = +15)',
                tone: 'amber',
              },
              {
                id: 'all-ones',
                stepLabel: '4. All-1s Fraction',
                sourceCallback: 'From: Biggest Normal',
                prompt: 'Turn all 10 fraction switches ON. What significand times 2¹⁵ gives the max value?',
                choices: [
                  { id: '2047', label: '2 − 2⁻¹⁰ = 2047/1024 → 65,504', isCorrect: true, feedback: '(2047/1024) × 32,768 = 2047 × 32 = 65,504!' },
                  { id: '2', label: '2.0 × 2¹⁵ = 65,536', isCorrect: false, feedback: 'A finite row of fraction switches stops 1/1024 shy of 2.0.' },
                ],
                outputChip: '2047/1024 × 2¹⁵ = 65,504',
                tone: 'emerald',
              },
            ],
            finalChambers: [
              { label: 'Sign', value: '0 (w=5, t=10)', tone: 'rose', stepId: 'widths' },
              { label: 'Exponent', value: '11110 (30, e=+15)', tone: 'amber', stepId: 'max-exp' },
              { label: 'Fraction', value: '1111111111 (65,504)', tone: 'emerald', stepId: 'all-ones' },
            ],
          },
        ],
      },
      prompt: 'Choose a target, lock each step from top to bottom, and watch all three chambers fill in.',
      ahaText:
        'Every IEEE 754 float uses this exact same 4-step pipeline: Sign, Binary, Normalize, and Centered Bias.',
    },
  ],
};
