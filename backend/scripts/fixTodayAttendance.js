/**
 * Insert today's attendance for all 55 students (1 record each).
 * Uses the actual system date so the dashboard "Today" card works.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db    = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

const today = new Date().toISOString().slice(0, 10);
console.log('System date:', today);

const sqliteDate = db.prepare("SELECT date('now') AS d").get().d;
console.log('SQLite date:', sqliteDate);

// Get all students with their class
const students = db.prepare(
  'SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

// Get one subject per class
const subjectByClass = {};
db.prepare('SELECT id, class_id FROM subjects ORDER BY id').all().forEach(s => {
  if (!subjectByClass[s.class_id]) subjectByClass[s.class_id] = s.id;
});

const ins = db.prepare(
  'INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);

// Insert for BOTH the hardcoded 2026-05-08 AND actual system date
const datesToInsert = new Set(['2026-05-08', today]);

const seed = db.transaction(() => {
  for (const s of students) {
    const subjId = subjectByClass[s.class_id] || 1;
    for (const d of datesToInsert) {
      const status = Math.random() < 0.88 ? 'present' : 'absent';
      ins.run(s.id, subjId, d, status);
    }
  }
});
seed();

// Verify for both dates
for (const d of datesToInsert) {
  const row = db.prepare(
    "SELECT COUNT(*) AS t, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?"
  ).get(d);
  console.log(`${d}: ${row.p} present / ${row.t} total`);
}

db.close();
