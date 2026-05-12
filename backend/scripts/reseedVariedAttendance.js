/**
 * Reseed attendance with VARIED daily numbers that always sum to 330.
 * Each day gets a different realistic distribution:
 *   Present: 220–285  (varies day to day)
 *   Late:    10–45
 *   Absent:  remainder (330 - present - late)
 * Total = exactly 330 every day.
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

// Seeded random for reproducibility per day
function seededRand(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const TOTAL   = 330;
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

const subsByClass = {};
subjects.forEach(s => {
  if (!subsByClass[s.class_id]) subsByClass[s.class_id] = [];
  subsByClass[s.class_id].push(s.id);
});

// Build ordered pairs (same order every day)
const pairs = [];
students.forEach(st => {
  (subsByClass[st.class_id] || []).forEach(sid =>
    pairs.push({ student_id: st.id, subject_id: sid })
  );
});

console.log(`Pairs per day: ${pairs.length}`);

// Clear existing
console.log('\n🗑  Clearing attendance…');
db.prepare('DELETE FROM attendance').run();

const ins = db.prepare(
  'INSERT INTO attendance (student_id, subject_id, date, status, marked_by) VALUES (?,?,?,?,2)'
);

// Generate varied counts per day
// Use day index as seed so it's deterministic but different each day
function dailyCounts(dayIndex, isToday) {
  const rand = seededRand(dayIndex * 7919 + 12345);

  if (isToday) {
    // Today: slightly higher attendance
    const present = 255 + Math.floor(rand() * 20);   // 255–274
    const late    = 15  + Math.floor(rand() * 20);   // 15–34
    const absent  = TOTAL - present - late;
    return { present, late, absent };
  }

  // Day of week effect: Monday/Friday slightly lower attendance
  const dateObj = new Date(allDays[dayIndex] + 'T00:00:00');
  const dow = dateObj.getDay(); // 1=Mon, 5=Fri
  const isMon = dow === 1, isFri = dow === 5;

  let presentBase = isMon ? 215 : isFri ? 220 : 230;
  let presentRange = 40;

  const present = presentBase + Math.floor(rand() * presentRange);
  const late    = 10 + Math.floor(rand() * 35);   // 10–44
  const absent  = TOTAL - present - late;

  // Safety clamp
  if (absent < 5) return { present: present - (5 - absent), late, absent: 5 };
  return { present, late, absent };
}

console.log('\n🌱 Seeding with varied daily distributions…');

const seed = db.transaction(() => {
  allDays.forEach((day, idx) => {
    const isToday = day === TODAY;
    const { present, late, absent } = dailyCounts(idx, isToday);

    const rand = seededRand(idx * 3571 + 99991);
    const statuses = shuffle([
      ...Array(present).fill('present'),
      ...Array(late).fill('late'),
      ...Array(absent).fill('absent'),
    ], rand);

    pairs.forEach((pair, i) => {
      ins.run(pair.student_id, pair.subject_id, day, statuses[i]);
    });
  });
});
seed();

// Verify
const total = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
console.log(`\nTotal records: ${total.toLocaleString()}`);

// Show past 30 days
const past30 = db.prepare(
  `SELECT date,
          SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
          SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late,
          SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent,
          COUNT(*) AS total
   FROM attendance
   WHERE date >= date('now','-30 days')
   GROUP BY date ORDER BY date`
).all();

console.log(`\nPast 30 days (${past30.length} school days) — P=Present L=Late A=Absent:`);
past30.forEach(d => {
  const sum = d.present + d.late + d.absent;
  console.log(`  ${d.date}: P=${String(d.present).padStart(3)} L=${String(d.late).padStart(2)} A=${String(d.absent).padStart(2)} | Total=${sum}`);
});

// Verify all days sum to 330
const allDayCheck = db.prepare(
  `SELECT date, COUNT(*) AS total FROM attendance GROUP BY date ORDER BY date`
).all();
const allCorrect = allDayCheck.every(d => d.total === 330);
console.log(`\n✅ All ${allDayCheck.length} days sum to 330: ${allCorrect}`);

db.close();
