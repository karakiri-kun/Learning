import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase', 'migrations');

interface ActivePolicy {
  table: string;
  policy: string;
  file: string;
  body: string;
}

function stripSqlComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\r\n]*/g, ' ');
}

function replayMigrations(): Map<string, ActivePolicy> {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const active = new Map<string, ActivePolicy>();
  const dropRe = /^drop\s+policy\s+(?:if\s+exists\s+)?"([^"]+)"\s+on\s+(?:public\.)?([a-z_][a-z0-9_]*)\b/i;
  const createRe = /^create\s+policy\s+"([^"]+)"\s+on\s+(?:public\.)?([a-z_][a-z0-9_]*)([\s\S]+)$/i;

  for (const file of files) {
    const raw = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const cleaned = stripSqlComments(raw);
    const statements = cleaned.split(';');

    for (const stmt of statements) {
      const trimmed = stmt.trim();
      if (!trimmed) continue;

      const dropMatch = trimmed.match(dropRe);
      if (dropMatch) {
        const policy = dropMatch[1].toLowerCase();
        const table = dropMatch[2].toLowerCase();
        active.delete(`${table}::${policy}`);
        continue;
      }

      const createMatch = trimmed.match(createRe);
      if (createMatch) {
        const policy = createMatch[1].toLowerCase();
        const table = createMatch[2].toLowerCase();
        const body = createMatch[3];
        active.set(`${table}::${policy}`, { table, policy, file, body });
      }
    }
  }

  return active;
}

test('Supabase RLS migrations have zero self-recursive table policies after replay', () => {
  const activePolicies = replayMigrations();
  assert.ok(
    activePolicies.size >= 15,
    `Expected at least 15 active RLS policies across migrations, found ${activePolicies.size}`
  );

  for (const entry of activePolicies.values()) {
    const selfQueryRe = new RegExp(`\\b(?:from|join)\\s+(?:public\\.)?${entry.table}\\b`, 'i');
    assert.equal(
      selfQueryRe.test(entry.body),
      false,
      `Self-recursive RLS policy "${entry.policy}" on "${entry.table}" (defined in ${entry.file}) queries its own table directly`
    );
  }
});

test('Migration 005 defines SECURITY DEFINER is_study_group_member helper with locked search_path and grants', () => {
  const migrationPath = path.join(MIGRATIONS_DIR, '005_fix_study_group_members_rls_recursion.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  assert.match(sql, /create\s+or\s+replace\s+function\s+public\.is_study_group_member\s*\(/i);
  assert.match(sql, /security\s+definer/i);
  assert.match(sql, /set\s+search_path\s*=\s*''/i);
  assert.match(sql, /revoke\s+all\s+on\s+function\s+public\.is_study_group_member\(uuid\)\s+from\s+public/i);
  assert.match(sql, /grant\s+execute\s+on\s+function\s+public\.is_study_group_member\(uuid\)\s+to\s+authenticated/i);
  assert.match(sql, /grant\s+select,\s*insert,\s*delete\s+on\s+table\s+public\.study_group_members\s+to\s+authenticated/i);
});

test('Active study_group_members policies permit zero direct INSERTs and self_upsert_score enforces membership', () => {
  const activePolicies = replayMigrations();

  const memberInsertPolicies = [...activePolicies.values()].filter(
    (entry) =>
      entry.table === 'study_group_members' &&
      /\bfor\s+(?:insert|all)\b/i.test(entry.body)
  );
  assert.equal(
    memberInsertPolicies.length,
    0,
    `Expected zero active INSERT/ALL policies on study_group_members, found: ${memberInsertPolicies
      .map((p) => `${p.policy} (${p.file})`)
      .join(', ')}`
  );

  const upsertScore = activePolicies.get('study_group_scores::self_upsert_score');
  assert.ok(upsertScore, 'Expected active "self_upsert_score" policy on public.study_group_scores');

  const usingMatch = upsertScore.body.match(/\busing\s*\(([\s\S]+?)\)\s*with\s+check\s*\(([\s\S]+)\)/i);
  assert.ok(
    usingMatch,
    'Expected "self_upsert_score" to declare both USING and WITH CHECK clauses'
  );
  assert.match(usingMatch[1], /public\.is_study_group_member\(\s*group_id\s*\)/i);
  assert.match(usingMatch[2], /public\.is_study_group_member\(\s*group_id\s*\)/i);
});

test('Migration 006 locks down study group joins, score bounds, and per-user IRT deduplication', () => {
  const migrationPath = path.join(MIGRATIONS_DIR, '006_lock_down_study_groups_and_irt_stats.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  assert.match(sql, /drop\s+policy\s+if\s+exists\s+"owner_self_join_member"\s+on\s+public\.study_group_members/i);
  assert.match(sql, /revoke\s+insert\s+on\s+table\s+public\.study_group_members\s+from\s+authenticated/i);

  const createGroupMatch = sql.match(
    /create\s+or\s+replace\s+function\s+public\.create_study_group\s*\([\s\S]+?\$\$[\s\S]+?\$\$/i
  );
  assert.ok(createGroupMatch, 'Expected public.create_study_group definition in migration 006');
  assert.match(createGroupMatch[0], /security\s+definer/i);
  assert.match(createGroupMatch[0], /set\s+search_path\s*=\s*''/i);
  assert.match(sql, /revoke\s+all\s+on\s+function\s+public\.create_study_group\(text,\s*text,\s*text\)\s+from\s+public/i);
  assert.match(sql, /grant\s+execute\s+on\s+function\s+public\.create_study_group\(text,\s*text,\s*text\)\s+to\s+authenticated/i);

  const joinGroupMatch = sql.match(
    /create\s+or\s+replace\s+function\s+public\.join_study_group\s*\([\s\S]+?\$\$[\s\S]+?\$\$/i
  );
  assert.ok(joinGroupMatch, 'Expected public.join_study_group definition in migration 006');
  assert.match(joinGroupMatch[0], /security\s+definer/i);
  assert.match(joinGroupMatch[0], /set\s+search_path\s*=\s*''/i);
  assert.match(joinGroupMatch[0], /'member'\s*\)/i);
  assert.doesNotMatch(joinGroupMatch[0], /'owner'/i);
  assert.match(sql, /revoke\s+all\s+on\s+function\s+public\.join_study_group\(text,\s*text\)\s+from\s+public/i);
  assert.match(sql, /grant\s+execute\s+on\s+function\s+public\.join_study_group\(text,\s*text\)\s+to\s+authenticated/i);

  assert.match(sql, /study_group_scores_avg_mastery_pct_bounds/i);
  assert.match(sql, /check\s*\(\s*avg_mastery_pct\s+between\s+0\s+and\s+100\s*\)/i);
  assert.match(sql, /study_group_scores_passed_7d_bounds/i);
  assert.match(sql, /check\s*\(\s*passed_7d\s+between\s+0\s+and\s+500\s*\)/i);

  assert.match(sql, /create\s+table\s+if\s+not\s+exists\s+internal\.item_irt_user_votes/i);
  assert.match(sql, /primary\s+key\s*\(\s*course_id,\s*problem_id,\s*user_id\s*\)/i);
  assert.match(sql, /least\s*\(\s*3600000/i);
  assert.match(sql, /on\s+conflict\s*\(\s*course_id,\s*problem_id,\s*user_id\s*\)\s+do\s+nothing\s+returning\s+user_id/i);
});
