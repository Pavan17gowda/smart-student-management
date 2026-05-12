/**
 * Add attendance for any missing school days up to today.
 * Each missing day gets exactly 330 records (varied distribution).
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 0x100000000; };
}
function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function schoolDays(s, e) {
  const days = [], cur = new Date(s + 'T00:00:00'), end = new Date(e + 'T00:00:00');
  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6) days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const TODAY = new Date().toISOString().slice(0, 10);
console.log('Today:', TODAY);

// Find the last date that has records
const lastDate = db.prepare(
  'SELECT MAX(date) AS d FROM attendance'
).get().d;
console.log('Last attendance date in DB:', lastDate);

// Get all school days from day after last date up to today
const startFrom = lastDate
  ? (() => { const d = new Date(lastDate + 'T00:00:00'); d.setDate(d.getDate() + 1); return d.toISOString().slice(0,10); })()
  : '2026-01-06';

const missingDays = schoolDays(startFrom, TODAY);
console.log(`Missing school days to add: ${missingDays.length} (${missingDays.join(', ')})`);

if (missingDays.length === 0) {
  console.log('✅ No missing days — attendance is up to date!');
  db.close();
  process.exit(0);
}

// Load pairs (student × subject) — 330 total
const students = db.prepare('SELECT id FROM students WHERE is_active=1 ORDER BY roll_number').all();
const subjects  = db.prepare('SELECT id FROM subjects WHERE class_id=1 ORDER BY id').all();
const pairs = [];
students.forEach(st => subjects.forEach(sub => pairs.push({ student_id: st.id, subject_id: sub.id })));
console.log(`Pairs per day: ${pairs.length}`);

const ins = db.prepare(
  'INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);

const seed = db.transaction(() => {
  missingDays.forEach((day, idx) => {
    const rand  = seededRand((idx + 500) * 7919 + 12345);
    const dow   = new Date(day + 'T00:00:00').getDay();
    const base  = (dow === 1 || dow === 5) ? 218 : 232;
    const present = base + Math.floor(rand() * 38);
    const late    = 10  + Math.floor(rand() * 33);
    const absent  = 330 - present - late;

    const statuses = shuffle([
      ...Array(present).fill('present'),
      ...Array(late).fill('late'),
      ...Array(Math.max(absent, 0)).fill('absent'),
    ], seededRand((idx + 500) * 3571 + 99991));

    pairs.forEach((p, i) => ins.run(p.student_id, p.subject_id, day, statuses[i] || 'absent'));
  });
});
seed();

// Verify
missingDays.forEach(day => {
  const row = db.prepare(
    "SELECT SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p, SUM(CASE WHEN status='late' THEN 1 ELSE 0 END) AS l, SUM(CASE WHEN status='absent' THEN 1 ELSE 0 END) AS a, COUNT(*) AS t FROM attendance WHERE date=?"
  ).get(day);
  console.log(`✅ ${day}: P=${row.p} L=${row.l} A=${row.a} Total=${row.t}`);
});

db.close();
