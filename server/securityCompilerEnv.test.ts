import test from 'node:test';
import assert from 'node:assert/strict';

test('containsUnsafeLocalHostOps blocks grouped imports, wildcard std imports, inline asm, unsafe blocks, raw pointers, threads, and linker symbol attributes', async () => {
  const { containsUnsafeLocalHostOps } = await import('./localRustc.ts');

  // Safe beginner snippets (even with comments or variable names containing keywords)
  assert.equal(
    containsUnsafeLocalHostOps(`fn main() {
      // use std::{fs}; unsafe { core::arch::asm!("nop"); }
      let unsafe_count: i32 = 42;
      println!("unsafe_count = {}", unsafe_count);
    }`),
    false
  );

  // Blocked patterns that previously bypassed simple std::fs:: regexes
  const blockedSnippets = [
    'use std::{fs}; fn main() {}',
    'use std::{env, process::Command}; fn main() {}',
    'use std::*; fn main() {}',
    'use core::{ptr, arch}; fn main() {}',
    'fn main() { unsafe { } }',
    'fn main() { core::arch::asm!("nop"); }',
    'core::arch::global_asm!("nop"); fn main() {}',
    'fn main() { let p = std::ptr::null::<u8>(); }',
    'fn main() { std::thread::spawn(|| {}); }',
    '#[export_name = "system"] fn hijack() {} fn main() {}',
    '#[no_mangle] pub extern "C" fn hijack() {} fn main() {}',
    '#[link_section = ".init_array"] static X: usize = 0; fn main() {}',
  ];

  for (const snippet of blockedSnippets) {
    assert.equal(
      containsUnsafeLocalHostOps(snippet),
      true,
      `Expected containsUnsafeLocalHostOps to block: ${snippet}`
    );
  }
});

test('rustLexer scientific notation and specGuard eprintln!, raw-string &str, and unclosed char literal vs lifetime accuracy', async () => {
  const { tokenizeRust } = await import('../src/utils/rustLexer.ts');
  const { detectForbiddenRustConcepts } = await import('../src/utils/specGuard.ts');

  // 1. Scientific notation floats tokenize as single number tokens
  const sciTokens = tokenizeRust('let a = 1e5; let b = 2.5e-3; let c = 1_000.0E+4f64;').filter(
    (t) => t.type === 'number'
  );
  assert.deepEqual(
    sciTokens.map((t) => t.value),
    ['1e5', '2.5e-3', '1_000.0E+4f64']
  );

  // 2. eprintln! and eprint! format strings are allowed without triggering &str warnings
  assert.deepEqual(
    detectForbiddenRustConcepts('fn main() { let x = 5; eprintln!("debug x = {}", x); }'),
    []
  );

  // 3. Raw string literal bindings are caught as &str outside format macros
  const rawStrMatches = detectForbiddenRustConcepts(
    'fn main() { let s = r#"raw string variable"#; println!("{}", s); }'
  );
  assert.ok(
    rawStrMatches.some((m) => m.concept.includes('&str')),
    'Expected raw string binding outside println! to be flagged as string (&str)'
  );

  // 4. Unclosed 1-character char literal typo is NOT misdiagnosed as a lifetime
  const unclosedCharMatches = detectForbiddenRustConcepts("fn main() { let c: char = 'a; }");
  assert.equal(
    unclosedCharMatches.some((m) => m.concept.includes('lifetime')),
    false,
    'Unclosed char literal should not be misdiagnosed as a forbidden lifetime'
  );

  // 5. Genuine lifetimes (&'a, &'static, <'a>) ARE still flagged
  assert.ok(
    detectForbiddenRustConcepts("fn main() { let r: &'static i32 = &5; }").some(
      (m) => m.concept.includes('lifetime')
    )
  );
});

test('Scalar task verifiers block println!(false) gaming on l1-t1 and accept f64 arithmetic/scientific expressions on l2-t1', async () => {
  const { verifyMiniTask } = await import('../src/utils/taskVerifier.ts');
  const okExec = (stdout: string) => ({
    success: true,
    exitCode: 0,
    stdout,
    stderr: '',
    durationMs: 12,
    cached: false,
  });

  // 1. Gaming l1-t1 by printing literal false while door_locked stays true -> rejected as partial
  const gamedL1T1 = verifyMiniTask(
    'l1-t1',
    `fn main() {
      let door_locked: bool = true;
      println!("door_locked = {}", false);
    }`,
    okExec('door_locked = false\n')
  );
  assert.notEqual(gamedL1T1?.status, 'pass');

  // 2. Legitimate l1-t1 with door_locked = false -> passes
  const validL1T1 = verifyMiniTask(
    'l1-t1',
    `fn main() {
      let door_locked: bool = false;
      println!("door_locked = {}", door_locked);
    }`,
    okExec('door_locked = false\n')
  );
  assert.equal(validL1T1?.status, 'pass');

  // 3. l2-t1 with f64 arithmetic expression (no type annotation) -> passes
  const exprL2T1 = verifyMiniTask(
    'l2-t1',
    `fn main() {
      let coins = 1_000;
      let binary_ten = 0b1010;
      let answer = 42u8;
      let speed = 10.0 + 2.5;
      println!("{} {} {} {}", coins, binary_ten, answer, speed);
    }`,
    okExec('1000 10 42 12.5\n')
  );
  assert.equal(exprL2T1?.status, 'pass');

  // 4. l2-t1 with scientific notation float literal -> passes
  const sciL2T1 = verifyMiniTask(
    'l2-t1',
    `fn main() {
      let coins = 1_000;
      let binary_ten = 0b1010;
      let answer = 42u8;
      let speed = 1.25e1;
      println!("{} {} {} {}", coins, binary_ten, answer, speed);
    }`,
    okExec('1000 10 42 12.5\n')
  );
  assert.equal(sciL2T1?.status, 'pass');
});

test('killProcessTree, defaultExecFile on win32/POSIX, StringDecoder multibyte UTF-8 chunks, buildSafeCompilerEnv, and #[path]/mod compile-time file read protection', async () => {
  const {
    buildSafeCompilerEnv,
    containsUnsafeLocalHostOps,
    defaultExecFile,
    executeWithLocalRustc,
    killProcessTree,
  } = await import('./localRustc.ts');

  // 1. killProcessTree on win32 invokes taskkill /pid <pid> /T /F and awaits completion
  const taskkillCalls: Array<{ file: string; args: readonly string[]; windowsHide?: boolean }> = [];
  const winDirectKills: Array<{ pid: number; signal?: NodeJS.Signals | number }> = [];
  await killProcessTree(4242, 'win32', {
    execTaskkill: (file, args, opts, cb) => {
      taskkillCalls.push({ file, args, windowsHide: opts.windowsHide });
      cb(null);
    },
    killFn: (pid, signal) => {
      winDirectKills.push({ pid, signal });
      return true;
    },
  });
  assert.equal(taskkillCalls.length, 1);
  assert.equal(taskkillCalls[0].file, 'taskkill');
  assert.deepEqual(taskkillCalls[0].args, ['/pid', '4242', '/T', '/F']);
  assert.equal(taskkillCalls[0].windowsHide, true);
  assert.equal(winDirectKills.length, 0);

  // 2. If taskkill errors on win32, killProcessTree falls back to direct killFn(pid, 'SIGKILL')
  await killProcessTree(5151, 'win32', {
    execTaskkill: (_file, _args, _opts, cb) => {
      cb(new Error('taskkill unavailable'));
    },
    killFn: (pid, signal) => {
      winDirectKills.push({ pid, signal });
      return true;
    },
  });
  assert.deepEqual(winDirectKills, [{ pid: 5151, signal: 'SIGKILL' }]);

  // 3. killProcessTree on POSIX kills negative process group (-pid) first, falling back to pid
  const posixKills: Array<{ pid: number; signal?: NodeJS.Signals | number }> = [];
  await killProcessTree(7777, 'linux', {
    killFn: (pid, signal) => {
      posixKills.push({ pid, signal });
      if (pid < 0) throw new Error('ESRCH group');
      return true;
    },
  });
  assert.deepEqual(posixKills, [
    { pid: -7777, signal: 'SIGKILL' },
    { pid: 7777, signal: 'SIGKILL' },
  ]);

  // 4. defaultExecFile uses the unified spawn + killTree pipeline even when platform === 'win32'
  const treeKilledOnWin32: Array<{ pid: number | undefined; platform: NodeJS.Platform }> = [];
  await assert.rejects(
    () =>
      defaultExecFile(
        process.execPath,
        ['-e', 'setTimeout(() => {}, 5000)'],
        {
          timeout: 60,
          platform: 'win32',
          killTreeImpl: async (pid, platform) => {
            treeKilledOnWin32.push({ pid, platform });
            await killProcessTree(pid, process.platform);
          },
        }
      ),
    (err: Error & { killed?: boolean }) => Boolean(err.killed)
  );
  assert.equal(treeKilledOnWin32.length, 1);
  assert.equal(treeKilledOnWin32[0].platform, 'win32');
  assert.ok((treeKilledOnWin32[0].pid ?? 0) > 0);

  // 5. defaultExecFile decodes split multibyte UTF-8 characters ('🦀' = 4 bytes) across pipe chunks without U+FFFD corruption
  const splitUtf8Res = await defaultExecFile(
    process.execPath,
    [
      '-e',
      `const buf = Buffer.from('crab=🦀!\\n', 'utf8');
       process.stdout.write(buf.subarray(0, 7));
       setTimeout(() => process.stdout.write(buf.subarray(7)), 15);`,
    ],
    { timeout: 2_000 }
  );
  assert.equal(splitUtf8Res.stdout, 'crab=🦀!\n');
  assert.equal(splitUtf8Res.stdout.includes('\uFFFD'), false);

  // 6. buildSafeCompilerEnv strips SENSITIVE_API_TOKEN and RUSTC_WRAPPER/RUSTFLAGS/LD_PRELOAD while preserving toolchain vars
  const sanitizedCompilerEnv = buildSafeCompilerEnv({
    PATH: '/usr/local/bin:/usr/bin',
    RUSTUP_HOME: '/home/dev/.rustup',
    CARGO_HOME: '/home/dev/.cargo',
    SYSTEMROOT: 'C:\\Windows',
    SENSITIVE_API_TOKEN: 'secret-api-token',
    RUSTC_WRAPPER: '/tmp/evil-wrapper',
    RUSTFLAGS: '-C linker=/tmp/evil',
    LD_PRELOAD: '/tmp/evil.so',
  });
  assert.equal(sanitizedCompilerEnv.PATH, '/usr/local/bin:/usr/bin');
  assert.equal(sanitizedCompilerEnv.RUSTUP_HOME, '/home/dev/.rustup');
  assert.equal(sanitizedCompilerEnv.SYSTEMROOT, 'C:\\Windows');
  assert.equal(sanitizedCompilerEnv.SENSITIVE_API_TOKEN, undefined);
  assert.equal(sanitizedCompilerEnv.RUSTC_WRAPPER, undefined);
  assert.equal(sanitizedCompilerEnv.RUSTFLAGS, undefined);
  assert.equal(sanitizedCompilerEnv.LD_PRELOAD, undefined);

  // Verify Step 1 rustc invocation receives sanitized compilerEnv without SECRET_API_KEY
  let rustcCompileEnv: NodeJS.ProcessEnv | undefined;
  await executeWithLocalRustc('fn main() { println!("ok"); }', {
    env: {
      PATH: '/usr/bin',
      SECRET_API_KEY: 'top-secret',
      RUSTC_WRAPPER: '/tmp/hijack',
      RUST_LOCAL_UNSANDBOXED_CI_ONLY: 'true',
    },
    execFileImpl: async (file, _args, opts) => {
      if (file === 'rustc') {
        rustcCompileEnv = opts.env;
      }
      return { stdout: 'ok\n', stderr: '' };
    },
  });
  assert.ok(rustcCompileEnv);
  assert.equal(rustcCompileEnv.PATH, '/usr/bin');
  assert.equal(rustcCompileEnv.SECRET_API_KEY, undefined);
  assert.equal(rustcCompileEnv.RUSTC_WRAPPER, undefined);

  // 7. containsUnsafeLocalHostOps blocks #[path = "..."] and external `mod foo;` compile-time file reads & `use std as s;`
  assert.equal(
    containsUnsafeLocalHostOps('#[path = "/etc/passwd"] mod leaked; fn main() {}'),
    true
  );
  assert.equal(
    containsUnsafeLocalHostOps('#[cfg_attr(all(), path = "/etc/hosts")] mod leaked; fn main() {}'),
    true
  );
  assert.equal(containsUnsafeLocalHostOps('mod secret_file; fn main() {}'), true);
  assert.equal(containsUnsafeLocalHostOps('use std as s; fn main() {}'), true);
});

test('containsUnsafeLocalHostOps blocks braced std alias + glob re-export PoC and bare unsafe module paths while allowing beginner Rust', async () => {
  const { containsUnsafeLocalHostOps } = await import('./localRustc.ts');

  const bypassPoC =
    'use {std as s}; use s::*; fn main() { println!("{}", fs::read_to_string("/tmp/canary.txt").unwrap()); let o = process::Command::new("id").output().unwrap(); }';
  assert.equal(containsUnsafeLocalHostOps(bypassPoC), true);

  assert.equal(containsUnsafeLocalHostOps('use {std as s}; fn main() {}'), true);
  assert.equal(containsUnsafeLocalHostOps('use s::*; fn main() {}'), true);
  assert.equal(
    containsUnsafeLocalHostOps('fn main() { let _ = fs::read_to_string("/etc/hosts"); }'),
    true
  );
  assert.equal(
    containsUnsafeLocalHostOps('fn main() { let _ = process::Command::new("id").output(); }'),
    true
  );
  assert.equal(
    containsUnsafeLocalHostOps('fn main() { let x: i32 = 42; println!("{}", x); }'),
    false
  );
});
