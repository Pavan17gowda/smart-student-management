/**
 * Reseed attendance so students fall into exact percentage bands:
 *   3  students → > 90%   (92–97%)
 *  12  students → 80–90%  (81–89%)
 *  33  students → 60–80%  (61–79%)
 *   4  students → 50–60%  (51–59%)
 *   3  students → < 50%   (35–48%)
 * Total = 55 ✓
 *
 * Strategy:
 *  - Each student gets a fixed "present rate" drawn from their band.
 *  - For every (student, subject, day) record the status is decided by
 *    that student's personal rate (seeded per student so it's consistent).
 *  - Total records per day = 330 (55 × 6), but each student's slice
 *    reflects their individual rate.
 *  - Today's records are also added.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

function schoolDays(s, e) {
  const days = [], cur = new Date(s + 'T00:00:00'), end = new Date(e + 'T00:00:00');
  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6) days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

// Simple deterministic random from seed
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 0x100000000; };
}

const TODAY   = new Date().toISOString().slice(0, 10);
const allDays = schoolDays('2026-01-06', TODAY);
console.log(`Today: ${TODAY}  |  School days: ${allDays.length}`);

// ── Load students and SHUFFLE randomly ───────────────────────────────────────
const allStudents = db.prepare(
  'SELECT id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

// Fisher-Yates shuffle with a fixed seed so it's reproducible
function shuffleArr(arr, seed) {
  const a    = [...arr];
  const rand = seededRand(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const students = shuffleArr(allStudents, 20260512);
console.log(`Students: ${students.length} (shuffled randomly)`);

// ── Assign target present-rate to each student ────────────────────────────────
// Band definitions: [count, minPct, maxPct]
const BANDS = [
  { count:  3, min: 92, max: 97 },   // > 90%
  { count: 12, min: 81, max: 89 },   // 80–90%
  { count: 33, min: 61, max: 79 },   // 60–80%
  { count:  4, min: 51, max: 59 },   // 50–60%
  { count:  3, min: 35, max: 48 },   // < 50%
];

// Build rate array: one entry per student in roll-number order
const rates = [];
BANDS.forEach(band => {
  for (let i = 0; i < band.count; i++) {
    // Spread evenly within the band using midpoints
    const range = band.max - band.min;
    const step  = band.count === 1 ? 0 : range / (band.count - 1);
    const pct   = Math.round(band.min + step * i);
    rates.push(pct / 100);
  }
});
// rates.length === 55

console.log('\nAssigned rates (first 10):');
rates.slice(0, 10).forEach((r, i) => console.log(`  Student ${i+1}: ${Math.round(r*100)}%`));

// ── Load subjects ─────────────────────────────────────────────────────────────
const subjects = db.prepare(
  'SELECT id FROM subjects WHERE class_id=1 ORDER BY id'
).all();

// ── Clear and reseed ──────────────────────────────────────────────────────────
console.log('\n🗑  Clearing attendance…');
db.prepare('DELETE FROM attendance').run();

const ins = db.prepare(
  'INSERT INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);

console.log('🌱 Seeding per-student attendance…');

const seed = db.transaction(() => {
  students.forEach((student, si) => {
    const presentRate = rates[si];
    const rand        = seededRand(student.id * 9973 + 31337);

    subjects.forEach(subj => {
      // Use a counter approach: track how many present/absent so far
      // to stay exactly on target rate
      let totalSoFar   = 0;
      let presentSoFar = 0;

      allDays.forEach(day => {
        totalSoFar++;
        // Decide: should this slot be present to stay on target?
        const needed = Math.round(presentRate * totalSoFar);
        let status;
        if (presentSoFar < needed) {
          // Need more present — mark present or late
          status = rand() < 0.09 ? 'late' : 'present';
          presentSoFar++;
        } else {
          status = 'absent';
        }
        ins.run(student.id, subj.id, day, status);
      });
    });
  });
});
seed();

// ── Verify per-student percentages ───────────────────────────────────────────
console.log('\n📊 Verifying attendance percentages:');

const studentRows = db.prepare(
  'SELECT id, roll_number FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

const results = studentRows.map(s => {
  const row = db.prepare(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late,
            SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent
     FROM attendance WHERE student_id=?`
  ).get(s.id);
  const pct = row.total > 0 ? ((row.present + row.late) / row.total * 100).toFixed(1) : 0;
  return { roll: s.roll_number, pct: parseFloat(pct), ...row };
});

// Group by band
const band90plus = results.filter(r => r.pct > 90);
const band80_90  = results.filter(r => r.pct >= 80 && r.pct <= 90);
const band60_80  = results.filter(r => r.pct >= 60 && r.pct < 80);
const band50_60  = results.filter(r => r.pct >= 50 && r.pct < 60);
const bandBelow50= results.filter(r => r.pct < 50);

console.log(`\n  > 90%   : ${band90plus.length} students  → ${band90plus.map(r=>`${r.roll}(${r.pct}%)`).join(', ')}`);
console.log(`  80–90%  : ${band80_90.length}  students  → ${band80_90.map(r=>`${r.roll}(${r.pct}%)`).join(', ')}`);
console.log(`  60–80%  : ${band60_80.length}  students`);
console.log(`  50–60%  : ${band50_60.length}  students  → ${band50_60.map(r=>`${r.roll}(${r.pct}%)`).join(', ')}`);
console.log(`  < 50%   : ${bandBelow50.length}  students  → ${bandBelow50.map(r=>`${r.roll}(${r.pct}%)`).join(', ')}`);
console.log(`\n  Total   : ${results.length}`);

// Today's summary
const todayRow = db.prepare(
  `SELECT COUNT(*) AS t,
          SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p,
          SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS l,
          SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS a
   FROM attendance WHERE date=?`
).get(TODAY);
console.log(`\n📅 Today (${TODAY}): P=${todayRow.p} L=${todayRow.l} A=${todayRow.a} Total=${todayRow.t}`);

db.close();
