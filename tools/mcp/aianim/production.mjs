import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { harnesses, idPattern } from './review-registry.mjs';

const key = { type: 'string', pattern: idPattern.source };
const prose = { type: 'string', minLength: 1, maxLength: 6000 };
const revision = { type: 'integer', minimum: 1 };

export function productionTools(tool, task, dispatcher) {
  if (dispatcher) return [
    tool('dispatch_roster', '列出可点名的制作端身份', {}, 1),
    tool('dispatch_assign', '由独立调度者创建工单并指定唯一执行端。id 在同一项目内唯一', {
      task, id: key, assignee: key, brief: prose, deliverable: prose }, 1),
    tool('dispatch_reassign', '按版本改派未完成的工单，记录原因', {
      task, id: key, assignee: key, revision, reason: prose }, 1),
    tool('dispatch_board', '查看项目分工、阻塞和完成回报', { task }, 1),
  ];
  return [
    tool('production_inbox', '查看派给本制作端的工单，可按项目过滤', { task }, 1, []),
    tool('production_report', '向独立调度者报告本人工单的执行状态、阻塞或交付结果', {
      task, id: key, revision, state: { type: 'string', pattern: '^(running|blocked|done)$' }, note: prose }, 1),
  ];
}

const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function open(root) {
  const dir = path.join(root, 'out', '_production');
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'board.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout=5000;');
    for (let attempt = 1; ; attempt++) {
      try {
        if (db.prepare('PRAGMA journal_mode').get()?.journal_mode !== 'wal') {
          db.exec('PRAGMA journal_mode=WAL;');
        }
        db.exec(`PRAGMA synchronous=NORMAL;
          CREATE TABLE IF NOT EXISTS orders(
            task TEXT, id TEXT, assignee TEXT NOT NULL, brief TEXT NOT NULL, deliverable TEXT NOT NULL,
            state TEXT NOT NULL DEFAULT 'assigned', revision INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT '',
            PRIMARY KEY(task,id));
          CREATE TABLE IF NOT EXISTS participants(task TEXT, runtime TEXT, media TEXT, PRIMARY KEY(task,runtime,media));
          CREATE TABLE IF NOT EXISTS order_events(
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            task TEXT NOT NULL,
            order_id TEXT NOT NULL,
            revision INTEGER NOT NULL,
            action TEXT NOT NULL,
            actor TEXT NOT NULL,
            assignee TEXT NOT NULL,
            state TEXT NOT NULL,
            note TEXT NOT NULL DEFAULT '',
            at TEXT NOT NULL);
          CREATE INDEX IF NOT EXISTS idx_order_events_task_order ON order_events(task, order_id, seq);`);
        const cols = new Set(db.prepare('PRAGMA table_info(orders)').all().map(c => c.name));
        for (const col of ['created_at', 'updated_at']) {
          if (!cols.has(col)) {
            try { db.exec(`ALTER TABLE orders ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`); }
            catch (err) { if (!/duplicate column name/i.test(err?.message)) throw err; }
          }
        }
        return db;
      } catch (err) {
        if (attempt >= 8 || !/database is locked|SQLITE_BUSY/i.test(err?.message)) throw err;
        sleepSync(25 * attempt + Math.floor(Math.random() * 40));
      }
    }
  } catch (err) {
    try { db.close(); } catch { /* ignore close error */ }
    throw err;
  }
}

function withTx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore rollback errors if connection already aborted */ }
    throw err;
  }
}

export function participants(root, task) {
  const db = open(root);
  try { return db.prepare('SELECT runtime,media FROM participants WHERE task=?').all(task); }
  finally { db.close(); }
}

export function orderEvents(root, task, id = null) {
  const db = open(root);
  try {
    if (id === null) return db.prepare('SELECT * FROM order_events WHERE task=? ORDER BY seq').all(task);
    return db.prepare('SELECT * FROM order_events WHERE task=? AND order_id=? ORDER BY seq').all(task, id);
  } finally { db.close(); }
}

// All model-proposed mutations use the same dispatcher rules, committed together.
export async function applyDispatchPlan(root, task, operations) {
  if (!/^(?!\.)[A-Za-z0-9_.-]+$/.test(task) || !Array.isArray(operations) || operations.length > 64)
    throw Error('Invalid project or plan size');
  const roster = await harnesses();
  const db = open(root);
  try {
    return withTx(db, () => {
      const results = [];
      for (const op of operations) {
        if (!op || typeof op !== 'object' || Array.isArray(op)) throw Error('Invalid dispatch operation');
        if (typeof op.id !== 'string' || !idPattern.test(op.id)) throw Error('Invalid order id');
        if (!['assign', 'reassign'].includes(op.kind)) throw Error('Unknown dispatch action');
        const target = typeof op.assignee === 'string' ? roster.find(h => h.id === op.assignee) : null;
        if (!target) throw Error('Unknown assignee');
        if (op.kind === 'reassign' && (!Number.isSafeInteger(op.revision) || op.revision < 1))
          throw Error('Reassign requires a positive integer revision');
        const fields = op.kind === 'assign' ? ['brief', 'deliverable'] : ['reason'];
        if (!fields.every(k => typeof op[k] === 'string' && op[k].trim() && op[k].length <= 6000))
          throw Error('Missing or oversized order details');
        results.push(mutate(db, 'dispatch_' + op.kind, { ...op, task }, { dispatcher: true, target }));
      }
      return results;
    });
  } finally { db.close(); }
}

export async function productionCall(name, a, { dispatcher, caller, root }) {
  const allowed = dispatcher ? ['dispatch_roster','dispatch_assign','dispatch_reassign','dispatch_board']
    : ['production_inbox','production_report'];
  if (!allowed.includes(name) || process.env.ANIM_REVIEW_ACTIVE) throw Error('Role cannot perform this operation');
  const roster = await harnesses();
  if (!dispatcher && !roster.some(h => h.id === caller)) throw Error('Unbound production identity');
  if (name === 'dispatch_roster') return roster.map(({ id,runtime }) => ({ id,runtime }));
  const target = roster.find(h => h.id === a.assignee);
  if (a.assignee && !target) throw Error('Unknown assignee');
  const db = open(root);
  try {
    if (name === 'dispatch_board') {
      const rows = db.prepare('SELECT * FROM orders WHERE task=? ORDER BY id').all(a.task);
      const events = db.prepare('SELECT * FROM order_events WHERE task=? ORDER BY seq').all(a.task);
      const grouped = new Map();
      for (const ev of events) {
        let list = grouped.get(ev.order_id);
        if (!list) { list = []; grouped.set(ev.order_id, list); }
        list.push(ev);
      }
      return rows.map(row => ({ ...row, events: grouped.get(row.id) ?? [] }));
    }
    if (name === 'production_inbox') return db.prepare('SELECT * FROM orders WHERE assignee=? AND (? IS NULL OR task=?) ORDER BY task,id')
      .all(caller, a.task ?? null, a.task ?? null);
    return withTx(db, () => mutate(db, name, a, { dispatcher, caller, target }));
  } finally { db.close(); }
}

function mutate(db, name, a, { dispatcher, caller, target }) {
  const lookup = db.prepare('SELECT * FROM orders WHERE task=? AND id=?');
  const recordEvent = db.prepare(
    'INSERT INTO order_events(task,order_id,revision,action,actor,assignee,state,note,at) VALUES(?,?,?,?,?,?,?,?,?)');
  const row = lookup.get(a.task, a.id);
  const now = new Date().toISOString();
  if (name === 'dispatch_assign') {
    if (row) {
      if (row.assignee !== a.assignee || row.brief !== a.brief || row.deliverable !== a.deliverable) throw Error('Order id already in use');
    } else {
      db.prepare('INSERT INTO orders(task,id,assignee,brief,deliverable,created_at,updated_at) VALUES(?,?,?,?,?,?,?)')
        .run(a.task, a.id, a.assignee, a.brief, a.deliverable, now, now);
      recordEvent.run(a.task, a.id, 1, 'assign', 'dispatcher', a.assignee, 'assigned', '', now);
    }
  } else {
    if (!row || (!dispatcher && row.assignee !== caller)) throw Error('Order unavailable to this identity');
    if (row.revision !== a.revision) throw Error('Stale revision; read the current order');
    if (row.state === 'done') throw Error('Order is complete');
    if (name === 'dispatch_reassign') {
      db.prepare("UPDATE orders SET assignee=?,state='assigned',note=?,revision=revision+1,updated_at=? WHERE task=? AND id=?")
        .run(a.assignee, a.reason, now, a.task, a.id);
      recordEvent.run(a.task, a.id, row.revision + 1, 'reassign', 'dispatcher', a.assignee, 'assigned', a.reason, now);
    } else {
      if (a.state === 'done' && row.state !== 'running') throw Error('Start the order before reporting completion');
      db.prepare('UPDATE orders SET state=?,note=?,revision=revision+1,updated_at=? WHERE task=? AND id=?')
        .run(a.state, a.note, now, a.task, a.id);
      recordEvent.run(a.task, a.id, row.revision + 1, 'report', caller, row.assignee, a.state, a.note, now);
    }
  }
  if (target) db.prepare('INSERT OR IGNORE INTO participants(task,runtime,media) VALUES(?,?,?)').run(a.task,target.runtime,target.mediaHarness);
  return lookup.get(a.task,a.id);
}
