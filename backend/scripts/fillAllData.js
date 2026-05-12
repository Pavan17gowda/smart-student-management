/**
 * Fill ALL data for ALL 55 students:
 *  - Attendance: 60 school days (Jan–Apr 2024) per subject
 *  - Marks: every exam for their class
 *  - Fees: 6 months of tuition + library + sports fees
 *  - Today's attendance (so dashboard "Today" card shows data)
 *
 * Run: node scripts/fillAllData.js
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

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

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

// Generate school days (Mon–Fri) between two dates
function schoolDays(startStr, endStr) {
  const days = [];
  const cur  = new Date(startStr);
  const end  = new Date(endStr);
  while (cur <= end) {
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6) {
      days.push(cur.toISOString().slice(0, 10));
    }
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

// ── Load reference data ───────────────────────────────────────────────────────
const allStudents = db.prepare(
  'SELECT id, class_id, roll_number, first_name, last_name FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

const allExams = db.prepare(
  'SELECT id, class_id, max_marks, name FROM exams'
).all();

const allSubjects = db.prepare(
  'SELECT id, class_id FROM subjects'
).all();

const feeTypes = db.prepare('SELECT id, name, amount FROM fee_types').all();

// Build maps
const examsByClass   = {};
const subjectsByClass = {};
allExams.forEach(e => {
  if (!examsByClass[e.class_id]) examsByClass[e.class_id] = [];
  examsByClass[e.class_id].push(e);
});
allSubjects.forEach(s => {
  if (!subjectsByClass[s.class_id]) subjectsByClass[s.class_id] = [];
  subjectsByClass[s.class_id].push(s);
});

// ── Date ranges ───────────────────────────────────────────────────────────────
const attendanceDays = schoolDays('2024-01-08', '2024-04-30'); // ~80 school days
const today          = new Date().toISOString().slice(0, 10);

// Fee months
const feeMonths = [
  { due: '2024-01-31', paid_base: '2024-01-20' },
  { due: '2024-02-29', paid_base: '2024-02-18' },
  { due: '2024-03-31', paid_base: '2024-03-22' },
  { due: '2024-04-30', paid_base: '2024-04-19' },
  { due: '2024-05-31', paid_base: '2024-05-20' },
  { due: '2024-06-30', paid_base: '2024-06-18' },
];

// ── Prepared statements ───────────────────────────────────────────────────────
const upsertAtt = db.prepare(`
  INSERT OR REPLACE INTO attendance (student_id, subject_id, date, status, marked_by)
  VALUES (?, ?, ?, ?, 2)
`);

const upsertMark = db.prepare(`
  INSERT OR REPLACE INTO marks (student_id, exam_id, marks_obtained, grade)
  VALUES (?, ?, ?, ?)
`);

const upsertFee = db.prepare(`
  INSERT OR REPLACE INTO fees
    (student_id, fee_type_id, amount, paid_amount, due_date, paid_date, status, payment_method)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

// ── Main seed transaction ─────────────────────────────────────────────────────
console.log(`\n🚀 Filling data for ${allStudents.length} students…`);
console.log(`   Attendance days : ${attendanceDays.length} school days`);
console.log(`   Fee months      : ${feeMonths.length}`);
console.log(`   Exams           : ${allExams.length}`);

let attCount  = 0;
let markCount = 0;
let feeCount  = 0;

const fillAll = db.transaction(() => {
  for (const student of allStudents) {
    const subjects = subjectsByClass[student.class_id] || [];
    const exams    = examsByClass[student.class_id]    || [];

    // ── 1. ATTENDANCE ─────────────────────────────────────────────────────
    for (const subj of subjects) {
      for (const day of attendanceDays) {
        upsertAtt.run(student.id, subj.id, day, randStatus());
        attCount++;
      }
      // Today's attendance (so dashboard "Today" card shows live data)
      upsertAtt.run(student.id, subj.id, today, Math.random() < 0.85 ? 'present' : 'absent');
      attCount++;
    }

    // ── 2. MARKS ──────────────────────────────────────────────────────────
    for (const exam of exams) {
      // Realistic marks: mostly 55–95, occasional low scorers
      const obtained = randInt(
        exam.max_marks <= 50 ? 20 : 40,
        exam.max_marks
      );
      upsertMark.run(student.id, exam.id, obtained, calcGrade(obtained, exam.max_marks));
      markCount++;
    }

    // ── 3. FEES ───────────────────────────────────────────────────────────
    // Tuition fee (fee_type_id=1) for 6 months
    for (const month of feeMonths) {
      const r = Math.random();
      let status, paid, paidDate, method;

      if (r < 0.60) {
        status   = 'paid';
        paid     = 5000;
        paidDate = month.paid_base;
        method   = randPayMethod();
      } else if (r < 0.75) {
        status   = 'partial';
        paid     = [1000, 2000, 2500, 3000, 3500][randInt(0, 4)];
        paidDate = null;
        method   = randPayMethod();
      } else if (r < 0.88) {
        status   = 'pending';
        paid     = 0;
        paidDate = null;
        method   = null;
      } else {
        status   = 'overdue';
        paid     = 0;
        paidDate = null;
        method   = null;
      }
      upsertFee.run(student.id, 1, 5000, paid, month.due, paidDate, status, method);
      feeCount++;
    }

    // Library fee (fee_type_id=2) – annual, one record
    {
      const r = Math.random();
      const paid   = r < 0.70 ? 500 : r < 0.85 ? 0 : 250;
      const status = paid === 500 ? 'paid' : paid === 0 ? 'pending' : 'partial';
      const paidDate = status === 'paid' ? '2024-01-25' : null;
      upsertFee.run(student.id, 2, 500, paid, '2024-01-31', paidDate, status, status === 'paid' ? randPayMethod() : null);
      feeCount++;
    }

    // Sports fee (fee_type_id=3) – annual, one record
    {
      const r = Math.random();
      const paid   = r < 0.65 ? 300 : 0;
      const status = paid === 300 ? 'paid' : 'pending';
      const paidDate = status === 'paid' ? '2024-02-05' : null;
      upsertFee.run(student.id, 3, 300, paid, '2024-02-28', paidDate, status, status === 'paid' ? randPayMethod() : null);
      feeCount++;
    }
  }
});

fillAll();

// ── Summary ───────────────────────────────────────────────────────────────────
const totalAtt  = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const totalMark = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;
const totalFee  = db.prepare('SELECT COUNT(*) AS c FROM fees').get().c;

const feeSum = db.prepare(
  'SELECT SUM(paid_amount) AS collected, SUM(amount-paid_amount) AS pending FROM fees'
).get();

const gradeBreakdown = db.prepare(
  "SELECT grade, COUNT(*) AS cnt FROM marks GROUP BY grade ORDER BY grade"
).all();

const attBreakdown = db.prepare(
  "SELECT status, COUNT(*) AS cnt FROM attendance GROUP BY status"
).all();

const todayCount = db.prepare(
  `SELECT COUNT(*) AS c, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?`
).get(today);

console.log('\n✅ Data fill complete!');
console.log(`\n📊 Database totals:`);
console.log(`   Students    : ${allStudents.length}`);
console.log(`   Attendance  : ${totalAtt.toLocaleString()} records`);
console.log(`   Marks       : ${totalMark.toLocaleString()} records`);
console.log(`   Fee records : ${totalFee.toLocaleString()} records`);
console.log(`\n💰 Fee summary:`);
console.log(`   Collected   : ₹${Number(feeSum.collected||0).toLocaleString()}`);
console.log(`   Pending     : ₹${Number(feeSum.pending||0).toLocaleString()}`);
console.log(`\n📅 Today's attendance (${today}):`);
console.log(`   Present: ${todayCount.p || 0} / ${todayCount.c}`);
console.log(`\n🎓 Grade distribution:`);
gradeBreakdown.forEach(g => console.log(`   ${g.grade.padEnd(3)}: ${g.cnt}`));
console.log(`\n📋 Attendance breakdown:`);
attBreakdown.forEach(a => console.log(`   ${a.status.padEnd(8)}: ${a.cnt.toLocaleString()}`));

db.close();
