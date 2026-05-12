/**
 * Reseed attendance so that every school day has EXACTLY 330 records
 * (55 students × 6 subjects = 330) with realistic distribution:
 *   Present ~75%  ≈ 248
 *   Absent  ~15%  ≈ 49
 *   Late    ~10%  ≈ 33
 * Total = 330 per day, every day.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

function schoolDays(s, e) {
  const days = [], cur = new Date(s + 'T00:00:00'), end = new Date(e + 'T00:00:00');
  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6)
      days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

// Fisher-Yates shuffle
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const TODAY   = new Date().toISOString().slice(0, 10);
const allDays = schoolDays('2026-01-06', TODAY);

console.log(`Today: ${TODAY}  |  School days: ${allDays.length}`);

// Load students and subjects
const students = db.prepare(
  'SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

const subjects = db.prepare(
  'SELECT id, class_id FROM subjects ORDER BY class_id, id'
).all();

// Build list of (student_id, subject_id) pairs — exactly 330 per day
const pairs = [];
const subsByClass = {};
subjects.forEach(s => {
  if (!subsByClass[s.class_id]) subsByClass[s.class_id] = [];
  subsByClass[s.class_id].push(s.id);
});

students.forEach(st => {
  const subjIds = subsByClass[st.class_id] || [];
  subjIds.forEach(sid => pairs.push({ student_id: st.id, subject_id: sid }));
});

console.log(`Pairs per day: ${pairs.length}  (should be 330)`);
console.log(`Total records to insert: ${pairs.length * allDays.length}`);

// Clear existing
console.log('\n🗑  Clearing attendance…');
db.prepare('DELETE FROM attendance').run();

const ins = db.prepare(
  'INSERT INTO attendance (student_id, subject_id, date, status, marked_by) VALUES (?,?,?,?,2)'
);

// Distribution targets per 330 records:
//   Present: 248 (75.2%)
//   Absent:   49 (14.8%)
//   Late:     33 (10.0%)
// Total = 330 ✓
const PRESENT_COUNT = 248;
const ABSENT_COUNT  = 49;
const LATE_COUNT    = 33;
// (330 - 248 - 49 - 33 = 0, perfect)

console.log(`\nDistribution per day:`);
console.log(`  Present : ${PRESENT_COUNT}`);
console.log(`  Absent  : ${ABSENT_COUNT}`);
console.log(`  Late    : ${LATE_COUNT}`);
console.log(`  Total   : ${PRESENT_COUNT + ABSENT_COUNT + LATE_COUNT}`);

console.log('\n🌱 Seeding…');

const seed = db.transaction(() => {
  for (const day of allDays) {
    // Build status array of exactly 330 entries
    const statuses = [
      ...Array(PRESENT_COUNT).fill('present'),
      ...Array(ABSENT_COUNT).fill('absent'),
      ...Array(LATE_COUNT).fill('late'),
    ];
    shuffle(statuses);

    pairs.forEach((pair, i) => {
      ins.run(pair.student_id, pair.subject_id, day, statuses[i]);
    });
  }
});
seed();

// Verify
const total = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
console.log(`\nTotal records inserted: ${total.toLocaleString()}`);

// Check a sample day
const sampleDay = allDays[Math.floor(allDays.length / 2)];
const sample = db.prepare(
  `SELECT status, COUNT(*) AS cnt FROM attendance WHERE date=? GROUP BY status`
).all(sampleDay);
console.log(`\nSample day (${sampleDay}):`);
let sampleTotal = 0;
sample.forEach(r => { console.log(`  ${r.status.padEnd(8)}: ${r.cnt}`); sampleTotal += r.cnt; });
console.log(`  TOTAL   : ${sampleTotal}`);

// Check today
const todayStats = db.prepare(
  `SELECT status, COUNT(*) AS cnt FROM attendance WHERE date=? GROUP BY status`
).all(TODAY);
console.log(`\nToday (${TODAY}):`);
let todayTotal = 0;
todayStats.forEach(r => { console.log(`  ${r.status.padEnd(8)}: ${r.cnt}`); todayTotal += r.cnt; });
console.log(`  TOTAL   : ${todayTotal}`);

// Distinct students present today
const todayStudents = db.prepare(
  `SELECT COUNT(DISTINCT student_id) AS t,
          COUNT(DISTINCT CASE WHEN status='present' THEN student_id END) AS p
   FROM attendance WHERE date=?`
).get(TODAY);
console.log(`\nDistinct students today: ${todayStudents.p} present / ${todayStudents.t} total`);

// Past 30 days summary
const past30 = db.prepare(
  `SELECT date,
          SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
          SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent,
          SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late,
          COUNT(*) AS total
   FROM attendance
   WHERE date >= date('now','-30 days')
   GROUP BY date ORDER BY date`
).all();

console.log(`\nPast 30 days (${past30.length} school days):`);
past30.forEach(d => {
  console.log(`  ${d.date}: P=${d.present} A=${d.absent} L=${d.late} Total=${d.total}`);
});

db.close();
