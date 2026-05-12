/**
 * Add today's attendance with exactly 330 records (248P + 49A + 33L)
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const TODAY = new Date().toISOString().slice(0, 10);

// Delete any existing today records first
db.prepare('DELETE FROM attendance WHERE date=?').run(TODAY);

const students = db.prepare('SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number').all();
const subjects = db.prepare('SELECT id, class_id FROM subjects ORDER BY class_id, id').all();

const subsByClass = {};
subjects.forEach(s => {
  if (!subsByClass[s.class_id]) subsByClass[s.class_id] = [];
  subsByClass[s.class_id].push(s.id);
});

const pairs = [];
students.forEach(st => {
  (subsByClass[st.class_id] || []).forEach(sid => pairs.push({ student_id: st.id, subject_id: sid }));
});

// Exactly 330: 248 present, 49 absent, 33 late
const statuses = shuffle([
  ...Array(248).fill('present'),
  ...Array(49).fill('absent'),
  ...Array(33).fill('late'),
]);

const ins = db.prepare(
  'INSERT INTO attendance (student_id, subject_id, date, status, marked_by) VALUES (?,?,?,?,2)'
);

db.transaction(() => {
  pairs.forEach((p, i) => ins.run(p.student_id, p.subject_id, TODAY, statuses[i]));
})();

const row = db.prepare(
  `SELECT SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p,
          SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS a,
          SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS l,
          COUNT(*) AS total
   FROM attendance WHERE date=?`
).get(TODAY);

console.log(`Today (${TODAY}): Present=${row.p} Absent=${row.a} Late=${row.l} Total=${row.total}`);
db.close();
