/**
 * Add today's attendance (330 records) regardless of what's already there.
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

const TODAY = new Date().toISOString().slice(0, 10);
console.log('Adding attendance for:', TODAY);

// Delete existing today records first
const deleted = db.prepare('DELETE FROM attendance WHERE date=?').run(TODAY);
console.log(`Deleted ${deleted.changes} existing records for today`);

const students = db.prepare('SELECT id FROM students WHERE is_active=1 ORDER BY roll_number').all();
const subjects  = db.prepare('SELECT id FROM subjects WHERE class_id=1 ORDER BY id').all();
const pairs = [];
students.forEach(st => subjects.forEach(sub => pairs.push({ student_id: st.id, subject_id: sub.id })));
console.log(`Pairs: ${pairs.length}`);

const rand1 = seededRand(20260512 * 7919 + 12345);
const rand2 = seededRand(20260512 * 3571 + 99991);

const present = 245 + Math.floor(rand1() * 20);  // 245–264
const late    = 15  + Math.floor(rand1() * 25);  // 15–39
const absent  = 330 - present - late;

const statuses = shuffle([
  ...Array(present).fill('present'),
  ...Array(late).fill('late'),
  ...Array(Math.max(absent, 0)).fill('absent'),
], rand2);

const ins = db.prepare(
  'INSERT INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);

db.transaction(() => {
  pairs.forEach((p, i) => ins.run(p.student_id, p.subject_id, TODAY, statuses[i] || 'absent'));
})();

const row = db.prepare(
  "SELECT SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p, SUM(CASE WHEN status='late' THEN 1 ELSE 0 END) AS l, SUM(CASE WHEN status='absent' THEN 1 ELSE 0 END) AS a, COUNT(*) AS t FROM attendance WHERE date=?"
).get(TODAY);

console.log(`✅ ${TODAY}: Present=${row.p} Late=${row.l} Absent=${row.a} Total=${row.t}`);
db.close();
