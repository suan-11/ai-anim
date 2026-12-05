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

function open(root) {
  const dir = path.join(root, 'out', '_production');
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'board.sqlite'));
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS orders(
      task TEXT, id TEXT, assignee TEXT NOT NULL, brief TEXT NOT NULL, deliverable TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'assigned', revision INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '',
      PRIMARY KEY(task,id));
    CREATE TABLE IF NOT EXISTS participants(task TEXT, runtime TEXT, media TEXT, PRIMARY KEY(task,runtime,media));`);
  return db;
}

export function participants(root, task) {
  const db = open(root);
  try { return db.prepare('SELECT runtime,media FROM participants WHERE task=?').all(task); }
  finally { db.close(); }
}

// All model-proposed mutations use the same dispatcher rules, committed together.
export async function applyDispatchPlan(root, task, operations) {
  if (!/^(?!\.)[A-Za-z0-9_.-]+$/.test(task) || !Array.isArray(operations) || operations.length > 64)
    throw Error('Invalid project or plan size');
  const roster = await harnesses();
  const db = open(root);
  try {
    db.exec('BEGIN IMMEDIATE');
    const results = [];
    for (const op of operations) {
      const target = roster.find(h => h.id === op.assignee);
      if (!target || !idPattern.test(op.id) || typeof op.id !== 'string') throw Error('Unknown assignee or invalid order id');
      if (!['assign','reassign'].includes(op.kind)) throw Error('Unknown dispatch action');
      const fields = op.kind === 'assign' ? ['brief','deliverable'] : ['reason'];
      if (!fields.every(k => typeof op[k] === 'string' && op[k].trim() && op[k].length <= 6000))
        throw Error('Missing or oversized order details');
      results.push(mutate(db, 'dispatch_' + op.kind, { ...op, task }, { dispatcher: true, target }));
    }
    db.exec('COMMIT');
    return results;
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
    if (name === 'dispatch_board') return db.prepare('SELECT * FROM orders WHERE task=? ORDER BY id').all(a.task);
    if (name === 'production_inbox') return db.prepare('SELECT * FROM orders WHERE assignee=? AND (? IS NULL OR task=?) ORDER BY task,id')
      .all(caller, a.task ?? null, a.task ?? null);
    db.exec('BEGIN IMMEDIATE');
    const result = mutate(db, name, a, { dispatcher, caller, target });
    db.exec('COMMIT');
    return result;
  } finally { db.close(); } // Closing on failure rolls back the transaction.
}

function mutate(db, name, a, { dispatcher, caller, target }) {
  const lookup = db.prepare('SELECT * FROM orders WHERE task=? AND id=?');
  const row = lookup.get(a.task, a.id);
  if (name === 'dispatch_assign') {
    if (row) {
      if (row.assignee !== a.assignee || row.brief !== a.brief || row.deliverable !== a.deliverable) throw Error('Order id already in use');
    } else db.prepare('INSERT INTO orders(task,id,assignee,brief,deliverable) VALUES(?,?,?,?,?)')
      .run(a.task,a.id,a.assignee,a.brief,a.deliverable);
  } else {
    if (!row || (!dispatcher && row.assignee !== caller)) throw Error('Order unavailable to this identity');
    if (row.revision !== a.revision) throw Error('Stale revision; read the current order');
    if (row.state === 'done') throw Error('Order is complete');
    if (name === 'dispatch_reassign') {
      db.prepare("UPDATE orders SET assignee=?,state='assigned',note=?,revision=revision+1 WHERE task=? AND id=?")
        .run(a.assignee,a.reason,a.task,a.id);
    } else {
      if (a.state === 'done' && row.state !== 'running') throw Error('Start the order before reporting completion');
      db.prepare('UPDATE orders SET state=?,note=?,revision=revision+1 WHERE task=? AND id=?')
        .run(a.state,a.note,a.task,a.id);
    }
  }
  if (target) db.prepare('INSERT OR IGNORE INTO participants(task,runtime,media) VALUES(?,?,?)').run(a.task,target.runtime,target.mediaHarness);
  return lookup.get(a.task,a.id);
}
