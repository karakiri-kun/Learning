import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildChessInviteLink,
  buildPhoenixBroadcastMessage,
  buildPhoenixJoinMessage,
  convertMatchToChessGameRecord,
  extractChessRoomCodeFromInput,
  parsePhoenixBroadcastPayload,
  type ChessMatchRow,
} from './chessPvpClient.ts';

const SAMPLE_MATCH: ChessMatchRow = {
  id: '11111111-2222-3333-4444-555555555555',
  room_code: 'AB12CD34',
  white_uid: 'uid-white',
  black_uid: 'uid-black',
  white_name: 'Alice',
  black_name: 'Bob',
  time_control: 'rapid-10',
  fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
  pgn: '1. e4 e5',
  move_count: 2,
  status: 'completed',
  result: '1-0',
  termination: 'checkmate',
  created_at: '2026-12-27T10:00:00.000Z',
  updated_at: '2026-12-27T10:15:00.000Z',
};

test('extractChessRoomCodeFromInput parses full URLs, relative paths, raw codes, and rejects invalid inputs', () => {
  assert.equal(
    extractChessRoomCodeFromInput('https://mastery-workbench.fahrezapurnomo162.workers.dev/labs/chess?room=ae875631'),
    'AE875631'
  );
  assert.equal(extractChessRoomCodeFromInput('/labs/chess?room=A1B2C3D4'), 'A1B2C3D4');
  assert.equal(extractChessRoomCodeFromInput('  a1b2c3d4  '), 'A1B2C3D4');
  assert.equal(extractChessRoomCodeFromInput('https://example.com'), null);
  assert.equal(extractChessRoomCodeFromInput('ab'), null);
  assert.equal(extractChessRoomCodeFromInput(''), null);
});

test('buildChessInviteLink strips trailing slashes and normalizes room code', () => {
  assert.equal(
    buildChessInviteLink('https://learn.example.com///', ' ab12cd34 '),
    'https://learn.example.com/labs/chess?room=AB12CD34'
  );
  assert.equal(
    buildChessInviteLink('http://localhost:5173', 'wxyz9876'),
    'http://localhost:5173/labs/chess?room=WXYZ9876'
  );
});

test('buildPhoenixJoinMessage formats realtime room join frame', () => {
  const frame = buildPhoenixJoinMessage(' ab12cd34 ', '7');
  assert.equal(frame.topic, 'realtime:chess-room:AB12CD34');
  assert.equal(frame.event, 'phx_join');
  assert.equal(frame.ref, '7');
  assert.deepEqual(frame.payload, { config: { broadcast: { self: false } } });
});

test('buildPhoenixBroadcastMessage and parsePhoenixBroadcastPayload round-trip', () => {
  const frame = buildPhoenixBroadcastMessage('AB12CD34', SAMPLE_MATCH, '9');
  assert.equal(frame.topic, 'realtime:chess-room:AB12CD34');
  assert.equal(frame.event, 'broadcast');
  const parsed = parsePhoenixBroadcastPayload(JSON.stringify(frame));
  assert.ok(parsed);
  assert.equal(parsed.id, SAMPLE_MATCH.id);
  assert.equal(parsed.room_code, SAMPLE_MATCH.room_code);
  assert.equal(parsed.move_count, 2);
});

test('parsePhoenixBroadcastPayload rejects malformed frames', () => {
  assert.equal(parsePhoenixBroadcastPayload('not-json'), null);
  assert.equal(parsePhoenixBroadcastPayload(JSON.stringify({ event: 'phx_reply', payload: {} })), null);
  assert.equal(
    parsePhoenixBroadcastPayload(JSON.stringify({ event: 'broadcast', payload: { event: 'other', payload: {} } })),
    null
  );
});

test('convertMatchToChessGameRecord maps color and result for both players', () => {
  const whiteRecord = convertMatchToChessGameRecord(SAMPLE_MATCH, 'uid-white');
  assert.equal(whiteRecord.id, `pvp:${SAMPLE_MATCH.id}`);
  assert.equal(whiteRecord.userColor, 'white');
  assert.equal(whiteRecord.result, 'win');
  assert.equal(whiteRecord.terminationKind, 'checkmate');
  assert.deepEqual(whiteRecord.sans, ['e4', 'e5']);

  const blackRecord = convertMatchToChessGameRecord(SAMPLE_MATCH, 'uid-black');
  assert.equal(blackRecord.userColor, 'black');
  assert.equal(blackRecord.result, 'loss');
});

test('008_add_chess_matches.sql enforces RLS, grants, and hardened SECURITY DEFINER RPCs', () => {
  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/008_add_chess_matches.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.match(sql, /alter table public\.chess_matches enable row level security;/i);
  assert.match(sql, /grant select, update on table public\.chess_matches to authenticated;/i);
  assert.match(sql, /create or replace function public\.create_chess_match/i);
  assert.match(sql, /create or replace function public\.join_chess_match/i);
  assert.match(sql, /set search_path = ''/i);
  assert.match(sql, /revoke all on function public\.create_chess_match\(text, text\) from public;/i);
  assert.match(sql, /grant execute on function public\.join_chess_match\(text, text\) to authenticated;/i);
});
