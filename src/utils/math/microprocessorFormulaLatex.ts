export const MICROPROCESSOR_FORMULA_LATEX_OVERRIDES: Record<string, string> = {
  // Module 1: Architecture & Memory
  'mp-m1-f1': String.raw`N_{\text{addr}} = 2^k\;\text{bytes}`,
  'mp-m1-f2': String.raw`\text{Capacity} = 2^k \cdot w\;\text{bits}`,
  'mp-m1-f3': String.raw`T_{\text{clk}} = \frac{1}{f_{\text{clk}}}`,
  // Module 2: GPIO Registers
  'mp-m2-f1': String.raw`\text{DDRx}[i]=1 \Rightarrow \text{Out},\quad \text{DDRx}[i]=0 \land \text{PORTx}[i]=1 \Rightarrow \text{In + Pull-Up}`,
  'mp-m2-f2': String.raw`\text{REG} \mathrel{|}= (1 \ll k),\qquad \text{REG} \mathrel{\&}= \sim(1 \ll k)`,
  'mp-m2-f3': String.raw`\text{GPIO\_OUT\_W1TS\_REG} = (1 \ll k),\qquad \text{GPIO\_OUT\_W1TC\_REG} = (1 \ll k)`,
  // Module 3: Digital I/O, Relay & H-Bridge
  'mp-m3-f1': String.raw`R_{\text{LED}} = \frac{V_{\text{GPIO}} - V_F}{I_{\text{LED}}}`,
  'mp-m3-f2': String.raw`I_C = \frac{V_{\text{coil}}}{R_{\text{coil}}},\quad I_B \ge \frac{I_C}{h_{FE}},\quad R_B = \frac{V_{\text{GPIO}} - V_{BE}}{I_B}`,
  'mp-m3-f3': String.raw`V_{\text{avg}} = D \cdot V_{\text{supply}}`,
  // Module 4: ADC, DAC & Conditioning
  'mp-m4-f1': String.raw`Q = \frac{E_{\text{FSR}}}{2^M},\qquad E_{\text{FSR}} = V_{\text{REFHI}} - V_{\text{REFLO}}`,
  'mp-m4-f2': String.raw`N_{\text{comp}} = 2^M - 1`,
  'mp-m4-f3': String.raw`V_{\text{out}} = V_{\text{ref}} \cdot \frac{D}{2^N}`,
  // Module 5: Timers, Interrupts & Encoders
  'mp-m5-f1': String.raw`f_{\text{tick}} = \frac{f_{\text{APB}}}{P},\qquad N_{\text{alarm}} = f_{\text{tick}} \cdot T_{\text{target}}`,
  'mp-m5-f2': String.raw`T = \frac{1}{f},\qquad T_{\text{ON}} = D \cdot T,\qquad T_{\text{OFF}} = (1 - D) \cdot T`,
  'mp-m5-f3': String.raw`\text{CPR} = 4 \cdot \text{PPR}`,
  // Module 6: Serial (UART, SPI, I2C)
  'mp-m6-f1': String.raw`L_{\text{frame}} = 1 + N_{\text{data}} + N_{\text{parity}} + N_{\text{stop}},\qquad R_{\text{byte}} = \frac{\text{Baud}}{L_{\text{frame}}}`,
  'mp-m6-f2': String.raw`T_{\text{tx}} = \frac{N_{\text{bytes}} \cdot L_{\text{frame}}}{\text{Baud}}`,
  'mp-m6-f3': String.raw`\text{UART: }2\;\text{wires}\;\mid\;\text{I}^2\text{C: }2\;\text{wires}\;\mid\;\text{SPI: }3 + N_{\text{slaves}}`,
  // Module 7: Bilinear DSP & FSM
  'mp-m7-f1': String.raw`s = \frac{2}{T_s}\,\frac{1 - z^{-1}}{1 + z^{-1}}`,
  'mp-m7-f2': String.raw`y[n] = b_0\bigl(x[n] + x[n-1]\bigr) - a_1\,y[n-1],\qquad \alpha = \frac{\omega_c T_s}{2},\quad b_0 = \frac{\alpha}{1+\alpha}`,
  'mp-m7-f3': String.raw`f_s > 2\,f_{\max}`,
  // Module 8: FreeRTOS & Synchronization
  'mp-m8-f1': String.raw`U = \sum_{i=1}^{n}\frac{C_i}{T_i} \le n\bigl(2^{1/n} - 1\bigr)`,
  'mp-m8-f2': String.raw`H = \operatorname{LCM}(T_1, T_2, \dots, T_n)`,
  'mp-m8-f3': String.raw`\text{Ticks} = \operatorname{pdMS\_TO\_TICKS}(\text{ms}) = \frac{\text{ms}}{\text{portTICK\_PERIOD\_MS}}`,
};

export const MICROPROCESSOR_PROBLEM_PRIMARY_FORMULA_MAP: Record<string, string> = {
  'mp-m1-p1': 'mp-m1-f1',
  'mp-m1-p2': 'mp-m1-f3',
  'mp-m1-p3': 'mp-m1-f2',
  'mp-m2-p1': 'mp-m2-f1',
  'mp-m2-p2': 'mp-m2-f1',
  'mp-m2-p3': 'mp-m2-f2',
  'mp-m3-p1': 'mp-m3-f1',
  'mp-m3-p2': 'mp-m3-f2',
  'mp-m3-p3': 'mp-m3-f3',
  'mp-m3-p4': 'mp-m3-f2',
  'mp-m4-p1': 'mp-m4-f1',
  'mp-m4-p2': 'mp-m4-f2',
  'mp-m4-p3': 'mp-m4-f3',
  'mp-m5-p1': 'mp-m5-f1',
  'mp-m5-p2': 'mp-m5-f2',
  'mp-m5-p3': 'mp-m5-f3',
  'mp-m5-p4': 'mp-m5-f1',
  'mp-m6-p1': 'mp-m6-f2',
  'mp-m6-p2': 'mp-m6-f1',
  'mp-m6-p3': 'mp-m6-f3',
  'mp-m7-p1': 'mp-m7-f2',
  'mp-m7-p2': 'mp-m7-f3',
  'mp-m7-p3': 'mp-m5-f2',
  'mp-m7-p4': 'mp-m7-f3',
  'mp-m7-p5': 'mp-m7-f3',
  'mp-m8-p1': 'mp-m8-f1',
  'mp-m8-p2': 'mp-m8-f2',
  'mp-m8-p3': 'mp-m8-f3',
  'mp-m8-p4': 'mp-m8-f1',
};
