/**
 * Move ALL students to Grade 10 (split evenly: A & B sections)
 * Then rebuild attendance, marks and fees so subject/exam references are correct.
 * Run: node scripts/moveToClass10.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const Database = require('better-sqlite3');
const path     = require('path');

const DB_PATH = path.join(__dirname, '../data/sms.db');
const db      = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

// ── Helpers ───────────────────────────────────────────────────────────────────
function calcGrade(obtained, max) {
  const p = (obtained / max) * 100;
  if (p >= 90) return 'A+';
  if (p >= 80) return 'A';
  if (p >= 70) return 'B';
  if (p >= 60) return 'C';
  if (p >= 50) return 'D';
  return 'F';
}
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randStatus() {
  const r = Math.random();
  if (r < 0.80) return 'present';
  if (r < 0.92) return 'absent';
  if (r < 0.98) return 'late';
  return 'excused';
}
function randPayMethod() {
  return ['cash','bank_transfer','online','cheque'][randInt(0,3)];
}
function schoolDays(startStr, endStr) {
  const days = [];
  const cur  = new Date(startStr + 'T00:00:00');
  const end  = new Date(endStr   + 'T00:00:00');
  while (cur <= end) {
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6) days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const today    = '2026-05-08';
const allDays  = schoolDays('2026-01-06', '2026-05-08'); // full year up to today

// ── Step 1: Assign all students to Grade 10 A or B ───────────────────────────
const allStudents = db.prepare(
  'SELECT id, roll_number FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

console.log(`\n👥 Total students: ${allStudents.length}`);
console.log('📚 Assigning to Grade 10 A (class_id=1) and Grade 10 B (class_id=2)…');

// Split: first 28 → Grade 10 A, rest → Grade 10 B
const half = Math.ceil(allStudents.length / 2);
const updateClass = db.prepare('UPDATE students SET class_id=? WHERE id=?');

const assignClasses = db.transaction(() => {
  allStudents.forEach((s, i) => {
    const classId = i < half ? 1 : 2;
    updateClass.run(classId, s.id);
  });
});
assignClasses();

// Verify
const classCounts = db.prepare(
  `SELECT c.name || ' ' || c.section AS cls, COUNT(s.id) AS cnt
   FROM students s JOIN classes c ON s.class_id = c.id
   WHERE s.is_active=1 GROUP BY c.id ORDER BY c.id`
).all();
classCounts.forEach(r => console.log(`   ${r.cls}: ${r.cnt} students`));

// ── Step 2: Get Grade 10 subjects and exams ───────────────────────────────────
// Add Grade 10 exams if missing for class_id=2
const grade10Subjects = db.prepare(
  'SELECT id, class_id FROM subjects WHERE class_id IN (1,2)'
).all();

// Make sure class_id=2 has subjects (copy from class_id=1 if needed)
const subjectsA = grade10Subjects.filter(s => s.class_id === 1);
const subjectsB = grade10Subjects.filter(s => s.class_id === 2);

if (subjectsB.length === 0) {
  console.log('   Adding subjects for Grade 10 B…');
  const insertSubj = db.prepare(
    'INSERT OR IGNORE INTO subjects (name, code, class_id, teacher_id) VALUES (?,?,?,?)'
  );
  db.prepare('SELECT * FROM subjects WHERE class_id=1').all().forEach(s => {
    insertSubj.run(s.name, s.code + '_B', 2, 4);
  });
}

// Refresh
const allGrade10Subjects = db.prepare(
  'SELECT id, class_id FROM subjects WHERE class_id IN (1,2)'
).all();

// Grade 10 exams
let grade10Exams = db.prepare(
  'SELECT id, class_id, max_marks, name FROM exams WHERE class_id IN (1,2)'
).all();

// If class_id=2 has no exams, clone from class_id=1
const examsB = grade10Exams.filter(e => e.class_id === 2);
if (examsB.length === 0) {
  console.log('   Adding exams for Grade 10 B…');
  const insertExam = db.prepare(
    'INSERT OR IGNORE INTO exams (name, exam_type, class_id, subject_id, exam_date, max_marks) VALUES (?,?,2,?,?,?)'
  );
  db.prepare('SELECT * FROM exams WHERE class_id=1').all().forEach(e => {
    // find matching subject in class B
    const subjB = allGrade10Subjects.find(s => s.class_id === 2);
    insertExam.run(e.name, e.exam_type, subjB ? subjB.id : null, e.exam_date, e.max_marks);
  });
  grade10Exams = db.prepare(
    'SELECT id, class_id, max_marks FROM exams WHERE class_id IN (1,2)'
  ).all();
}

const subjectsByClass = { 1: [], 2: [] };
allGrade10Subjects.forEach(s => subjectsByClass[s.class_id].push(s));

const examsByClass = { 1: [], 2: [] };
grade10Exams.forEach(e => {
  if (examsByClass[e.class_id]) examsByClass[e.class_id].push(e);
});

console.log(`\n📖 Grade 10 A subjects: ${subjectsByClass[1].length}, exams: ${examsByClass[1].length}`);
console.log(`📖 Grade 10 B subjects: ${subjectsByClass[2].length}, exams: ${examsByClass[2].length}`);

// ── Step 3: Rebuild attendance, marks, fees ───────────────────────────────────
console.log('\n🗑  Clearing old attendance, marks, fees…');
db.prepare('DELETE FROM attendance').run();
db.prepare('DELETE FROM marks').run();
db.prepare('DELETE FROM fees').run();

const feeMonths = [
  { due: '2026-01-31', paid_base: '2026-01-20' },
  { due: '2026-02-28', paid_base: '2026-02-18' },
  { due: '2026-03-31', paid_base: '2026-03-22' },
  { due: '2026-04-30', paid_base: '2026-04-19' },
  { due: '2026-05-31', paid_base: null },
  { due: '2026-06-30', paid_base: null },
];

const insertAtt = db.prepare(
  'INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)'
);
const insertMark = db.prepare(
  'INSERT OR REPLACE INTO marks (student_id,exam_id,marks_obtained,grade) VALUES (?,?,?,?)'
);
const insertFee = db.prepare(
  'INSERT INTO fees (student_id,fee_type_id,amount,paid_amount,due_date,paid_date,status,payment_method) VALUES (?,?,?,?,?,?,?,?)'
);

// Reload students with updated class_id
const updatedStudents = db.prepare(
  'SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

let attCount = 0, markCount = 0, feeCount = 0;

console.log('🌱 Seeding attendance, marks, fees for all students in Grade 10…');

const seedAll = db.transaction(() => {
  for (const student of updatedStudents) {
    const subjects = subjectsByClass[student.class_id] || subjectsByClass[1];
    const exams    = examsByClass[student.class_id]    || examsByClass[1];

    // ATTENDANCE — all school days Jan–May 2026
    for (const subj of subjects) {
      for (const day of allDays) {
        const status = day === today
          ? (Math.random() < 0.88 ? 'present' : 'absent')
          : randStatus();
        insertAtt.run(student.id, subj.id, day, status);
        attCount++;
      }
    }

    // MARKS
    for (const exam of exams) {
      const obtained = randInt(
        exam.max_marks <= 50 ? 22 : 42,
        Math.floor(exam.max_marks * 0.98)
      );
      insertMark.run(student.id, exam.id, obtained, calcGrade(obtained, exam.max_marks));
      markCount++;
    }

    // FEES — tuition 6 months
    for (const month of feeMonths) {
      const isFuture = month.due > today;
      let status, paid, paidDate, method;
      if (isFuture) {
        status = Math.random() < 0.12 ? 'paid' : 'pending';
        paid   = status === 'paid' ? 5000 : 0;
        paidDate = status === 'paid' ? month.paid_base : null;
        method   = status === 'paid' ? randPayMethod() : null;
      } else {
        const r = Math.random();
        if (r < 0.62)      { status='paid';    paid=5000; paidDate=month.paid_base; method=randPayMethod(); }
        else if (r < 0.76) { status='partial'; paid=[1000,2000,2500,3000,3500][randInt(0,4)]; paidDate=null; method=randPayMethod(); }
        else if (r < 0.88) { status='pending'; paid=0; paidDate=null; method=null; }
        else               { status='overdue'; paid=0; paidDate=null; method=null; }
      }
      insertFee.run(student.id, 1, 5000, paid, month.due, paidDate, status, method);
      feeCount++;
    }
    // Library fee
    { const p=Math.random()<0.72?500:0; const st=p?'paid':'pending';
      insertFee.run(student.id,2,500,p,'2026-01-31',p?'2026-01-22':null,st,p?randPayMethod():null); feeCount++; }
    // Sports fee
    { const p=Math.random()<0.68?300:0; const st=p?'paid':'pending';
      insertFee.run(student.id,3,300,p,'2026-02-28',p?'2026-02-10':null,st,p?randPayMethod():null); feeCount++; }
  }
});

seedAll();

// ── Summary ───────────────────────────────────────────────────────────────────
const totAtt  = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const totMark = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;
const totFee  = db.prepare('SELECT COUNT(*) AS c FROM fees').get().c;
const feeSum  = db.prepare('SELECT SUM(paid_amount) AS col, SUM(amount-paid_amount) AS pen FROM fees').get();
const todayRow = db.prepare(
  `SELECT COUNT(*) AS t, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?`
).get(today);
const past30 = db.prepare(
  `SELECT date, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
          SUM(CASE WHEN status='absent' THEN 1 ELSE 0 END) AS absent
   FROM attendance WHERE date >= date('2026-05-08','-30 days')
   GROUP BY date ORDER BY date`
).all();
const byClass = db.prepare(
  `SELECT c.name||' '||c.section AS cls, COUNT(s.id) AS cnt
   FROM students s JOIN classes c ON s.class_id=c.id WHERE s.is_active=1 GROUP BY c.id`
).all();

console.log('\n✅ Done!\n');
console.log('👥 Students by class:');
byClass.forEach(r => console.log(`   ${r.cls}: ${r.cnt}`));
console.log(`\n📊 Records: attendance=${totAtt.toLocaleString()} marks=${totMark} fees=${totFee}`);
console.log(`💰 Collected=₹${Number(feeSum.col||0).toLocaleString()} Pending=₹${Number(feeSum.pen||0).toLocaleString()}`);
console.log(`📅 Today: ${todayRow.p}/${todayRow.t} present`);
console.log(`\n📈 Past 30 days (${past30.length} school days):`);
past30.forEach(d => console.log(`   ${d.date}: present=${d.present} absent=${d.absent}`));

db.close();
