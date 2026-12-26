import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { analyzeRustVariableTrace } from './rustTraceAnalyzer';
import { RustTraceInspectorPanel } from '../../components/code/RustTraceInspectorPanel';
import { CompilerOutputView } from '../../components/CompilerOutputView';
import { noop, renderHtml, stripHtmlTags } from '../../testUtils/ssrRender';

const BASE_OUTPUT_PROPS: React.ComponentProps<typeof CompilerOutputView> = {
  lessonId: 1,
  isRunningRust: false,
  executeResult: null,
  isOutputStale: false,
  diagnostics: [],
  taskVerification: null,
  activeDrill: null,
  drillCheckResult: null,
  hasNextTaskInLesson: false,
  onLoadNextTask: noop,
  isTutorLoading: false,
  tutorLoadingMode: null,
  liveStreamBody: '',
  tutorStatusText: '',
  tutorError: null,
  errorExplanation: null,
  onExplainError: noop,
  onCheckDrillCode: noop,
  onAskWhy: noop,
  onJumpToLine: noop,
};

test('analyzeRustVariableTrace distinguishes bind vs shadow with type change', () => {
  const code = [
    'fn main() {',
    '    // initial binding',
    '    let x: u8 = 5;',
    '    let x: bool = true;',
    '}',
  ].join('\n');

  const steps = analyzeRustVariableTrace(code);
  assert.equal(steps.length, 2);

  assert.equal(steps[0].line, 3);
  assert.equal(steps[0].name, 'x');
  assert.equal(steps[0].kind, 'bind');
  assert.equal(steps[0].mutable, false);
  assert.equal(steps[0].typeLabel, 'u8');
  assert.equal(steps[0].evaluatedValue, '5');
  assert.equal(steps[0].bitPreview, '0b0000_0101 · 0x05');

  assert.equal(steps[1].line, 4);
  assert.equal(steps[1].name, 'x');
  assert.equal(steps[1].kind, 'shadow');
  assert.equal(steps[1].typeLabel, 'bool');
  assert.equal(steps[1].evaluatedValue, 'true');
  assert.equal(steps[1].bitPreview, undefined);
});

test('analyzeRustVariableTrace tracks let mut and compound mutations', () => {
  const code = [
    'fn main() {',
    '    let mut n: i32 = 10;',
    '    n += 5;',
    '    n <<= 1;',
    '}',
  ].join('\n');

  const steps = analyzeRustVariableTrace(code);
  assert.equal(steps.length, 3);

  assert.equal(steps[0].kind, 'bind');
  assert.equal(steps[0].mutable, true);
  assert.equal(steps[0].evaluatedValue, '10');

  assert.equal(steps[1].kind, 'mutate');
  assert.equal(steps[1].line, 3);
  assert.equal(steps[1].evaluatedValue, '15');
  assert.equal(steps[1].bitPreview, '0b0000_1111 · 0x0f');

  assert.equal(steps[2].kind, 'mutate');
  assert.equal(steps[2].line, 4);
  assert.equal(steps[2].evaluatedValue, '30');
});

test('analyzeRustVariableTrace computes binary/hex integer and IEEE 754 f32 bitPreview', () => {
  const code = [
    'fn main() {',
    '    let mask: u8 = 0b0000_1111 & 0x05;',
    '    let temp = -6.5_f32;',
    '    let raw_bits = temp.to_bits();',
    "    let ascii = 'A' as u8;",
    '    let unknown = some_helper_call(mask);',
    '}',
  ].join('\n');

  const steps = analyzeRustVariableTrace(code);
  assert.equal(steps.length, 5);

  assert.equal(steps[0].evaluatedValue, '5');
  assert.equal(steps[0].bitPreview, '0b0000_0101 · 0x05');

  assert.equal(steps[1].typeLabel, 'f32');
  assert.equal(steps[1].evaluatedValue, '-6.5');
  assert.match(steps[1].bitPreview ?? '', /0xc0d00000/);

  assert.equal(steps[2].typeLabel, 'u32');
  assert.equal(steps[2].bitPreview, '0xc0d00000');

  assert.equal(steps[3].typeLabel, 'u8');
  assert.equal(steps[3].evaluatedValue, '65');
  assert.equal(steps[3].bitPreview, '0b0100_0001 · 0x41');

  assert.equal(steps[4].evaluatedValue, 'some_helper_call(mask)');
  assert.equal(steps[4].bitPreview, undefined);
});

test('RustTraceInspectorPanel SSR renders timeline steps and empty state cleanly', () => {
  const snippet = [
    'fn main() {',
    '    let mut slot: u8 = 5;',
    '    slot += 2;',
    '    let temp = -6.5_f32;',
    '}',
  ].join('\n');

  const html = renderHtml(
    React.createElement(RustTraceInspectorPanel, {
      code: snippet,
      onJumpToLine: noop,
      onClose: noop,
    })
  );
  const text = stripHtmlTags(html);

  assert.match(html, /data-testid="rust-trace-inspector-panel"/);
  assert.match(html, /data-testid="rust-trace-prev-btn"/);
  assert.match(html, /data-testid="rust-trace-next-btn"/);
  assert.match(text, /Step 1 of 3/);
  assert.match(text, /L2/);
  assert.match(text, /let mut/);
  assert.match(text, /0b0000_0101 · 0x05/);
  assert.match(text, /0xc0d00000/);

  const emptyHtml = renderHtml(
    React.createElement(RustTraceInspectorPanel, {
      code: 'fn main() {\n    println!("hi");\n}',
      onJumpToLine: noop,
    })
  );
  assert.match(emptyHtml, /data-testid="rust-trace-empty-state"/);
});

test('CompilerOutputView renders Step Trace toggle only when code is non-empty', () => {
  const withCodeHtml = renderHtml(
    React.createElement(CompilerOutputView, {
      ...BASE_OUTPUT_PROPS,
      code: 'fn main() {\n    let x: u8 = 5;\n}',
    })
  );
  assert.match(withCodeHtml, /data-testid="rust-trace-toggle-btn"/);

  const withoutCodeHtml = renderHtml(
    React.createElement(CompilerOutputView, {
      ...BASE_OUTPUT_PROPS,
      code: '   ',
    })
  );
  assert.doesNotMatch(withoutCodeHtml, /data-testid="rust-trace-toggle-btn"/);
});
