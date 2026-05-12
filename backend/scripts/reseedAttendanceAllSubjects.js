/**
 * Reseed attendance for ALL 55 students × ALL 6 subjects × 89 school days
 * Each student gets 1 record per subject per day (6 records/day/student)
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

function randStatus() {
  const r = Math.random();
  if (r < 0.80) return 'present';
  if (r < 0.92) return 'absent';
  if (r < 0.98) return 'late';
  return 'excused';
}
function schoolDays(s, e) {
  const days = [], cur = new Date(s + 'T00:00:00'), end = new Date(e + 'T00:00:00');
  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6)
      days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const TODAY   = new Date().toISOString().slice(0, 10);
const allDays = schoolDays('2026-01-06', TODAY);
console.log(`School days: ${allDays.length}  |  Today: ${TODAY}`);

// Load all students and all subjects
const students = db.prepare(
  'SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

const subjects = db.prepare(
  'SELECT id, class_id, name FROM subjects ORDER BY class_id, name'
).all();

// Map: class_id → [subject_ids]
const subjectsByClass = {};
subjects.forEach(s => {
  if (!subjectsByClass[s.class_id]) subjectsByClass[s.class_id] = [];
  subjectsByClass[s.class_id].push(s.id);
});

console.log(`Students: ${students.length}`);
console.log(`Subjects per class: ${Object.values(subjectsByClass)[0]?.length}`);
console.log(`Total records to insert: ${students.length} × ${Object.values(subjectsByClass)[0]?.length} × ${allDays.length} = ${students.length * 6 * allDays.length}`);

// Clear existing attendance
console.log('\n🗑  Clearing attendance…');
db.prepare('DELETE FROM attendance').run();

const ins = db.prepare(
  'INSERT INTO attendance (student_id, subject_id, date, status, marked_by) VALUES (?,?,?,?,2)'
);

console.log('🌱 Seeding attendance for all students × all subjects × all days…');

let count = 0;
const seed = db.transaction(() => {
  for (const student of students) {
    const subjIds = subjectsByClass[student.class_id] || [];
    for (const subjId of subjIds) {
      for (const day of allDays) {
        const status = day === TODAY
          ? (Math.random() < 0.88 ? 'present' : 'absent')
          : randStatus();
        ins.run(student.id, subjId, day, status);
        count++;
      }
    }
  }
});
seed();

// Verify
const total = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const todayRow = db.prepare(
  "SELECT COUNT(DISTINCT student_id) AS students, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present FROM attendance WHERE date=?"
).get(TODAY);

// Per-subject count
const perSubject = db.prepare(
  `SELECT s.name, COUNT(a.id) AS records
   FROM attendance a JOIN subjects s ON a.subject_id = s.id
   GROUP BY s.name ORDER BY s.name`
).all();

console.log(`\n✅ Done!`);
console.log(`Total attendance records : ${total.toLocaleString()}`);
console.log(`Today (${TODAY})         : ${todayRow.present} present / ${todayRow.students} students`);
console.log('\nRecords per subject:');
perSubject.forEach(r => console.log(`  ${r.name.padEnd(14)}: ${r.records.toLocaleString()}`));

db.close();
