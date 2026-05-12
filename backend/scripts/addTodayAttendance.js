require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

const today = new Date().toISOString().slice(0, 10); // actual today

const students = db.prepare('SELECT id, class_id FROM students WHERE is_active=1').all();
const allSubjects = db.prepare('SELECT id, class_id FROM subjects WHERE class_id IN (1,2)').all();
const subjectsByClass = { 1: [], 2: [] };
allSubjects.forEach(s => subjectsByClass[s.class_id].push(s));

const ins = db.prepare(
  'INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);

const seed = db.transaction(() => {
  for (const s of students) {
    const subjs = subjectsByClass[s.class_id] || subjectsByClass[1];
    for (const subj of subjs) {
      const status = Math.random() < 0.88 ? 'present' : 'absent';
      ins.run(s.id, subj.id, today, status);
    }
  }
});
seed();

const row = db.prepare(
  "SELECT COUNT(*) AS t, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?"
).get(today);

console.log(`Today (${today}): ${row.p} present / ${row.t} total`);
db.close();
