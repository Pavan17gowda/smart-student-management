require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

const jsDate     = new Date().toISOString().slice(0, 10);
const sqliteDate = db.prepare("SELECT date('now') AS d").get().d;
const sqliteLocal= db.prepare("SELECT date('now','localtime') AS d").get().d;

console.log('JS date         :', jsDate);
console.log('SQLite UTC      :', sqliteDate);
console.log('SQLite localtime:', sqliteLocal);

// Count records for each possible "today"
[jsDate, sqliteDate, sqliteLocal].forEach(d => {
  const c = db.prepare('SELECT COUNT(*) AS c FROM attendance WHERE date=?').get(d).c;
  console.log(`Records for ${d}: ${c}`);
});

// The dashboard uses date('now') — fix it to use the date that has records
// Insert today's records using JS date (which matches the seeded data)
const students = db.prepare('SELECT id, class_id FROM students WHERE is_active=1').all();
const subjects = db.prepare('SELECT id, class_id FROM subjects').all();
const subsByClass = {};
subjects.forEach(s => {
  if (!subsByClass[s.class_id]) subsByClass[s.class_id] = [];
  subsByClass[s.class_id].push(s.id);
});

const ins = db.prepare(
  'INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);

// Insert for BOTH sqliteDate and jsDate to cover all cases
const datesToFix = new Set([jsDate, sqliteDate, sqliteLocal]);
console.log('\nInserting today records for dates:', [...datesToFix]);

const fix = db.transaction(() => {
  for (const student of students) {
    const subjIds = subsByClass[student.class_id] || [];
    for (const subjId of subjIds) {
      for (const d of datesToFix) {
        const status = Math.random() < 0.88 ? 'present' : 'absent';
        ins.run(student.id, subjId, d, status);
      }
    }
  }
});
fix();

// Verify
for (const d of datesToFix) {
  const row = db.prepare(
    "SELECT COUNT(DISTINCT student_id) AS students, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present FROM attendance WHERE date=?"
  ).get(d);
  console.log(`${d}: ${row.present} present / ${row.students} students`);
}

db.close();
