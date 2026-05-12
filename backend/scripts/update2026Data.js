/**
 * Update all attendance and fee data to 2026 dates
 * - Attendance: past 30 school days (Apr 2026 - May 2026) + full year 2026
 * - Fees: Jan 2026 - Jun 2026
 * Run: node scripts/update2026Data.js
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

// Generate Mon–Fri school days between two dates
function schoolDays(startStr, endStr) {
  const days = [];
  const cur  = new Date(startStr + 'T00:00:00');
  const end  = new Date(endStr   + 'T00:00:00');
  while (cur <= end) {
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6) {
      days.push(cur.toISOString().slice(0, 10));
    }
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

// ── Clear old data ────────────────────────────────────────────────────────────
console.log('🗑  Clearing old attendance and fee data…');
db.prepare('DELETE FROM attendance').run();
db.prepare('DELETE FROM fees').run();
console.log('   Done.');

// ── Reference data ────────────────────────────────────────────────────────────
const allStudents = db.prepare(
  'SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

const allExams = db.prepare('SELECT id, class_id, max_marks FROM exams').all();
const allSubjects = db.prepare('SELECT id, class_id FROM subjects').all();
const feeTypes = db.prepare('SELECT id, amount FROM fee_types').all();

const examsByClass   = {};
const subjectsByClass = {};
allExams.forEach(e => {
  (examsByClass[e.class_id]    = examsByClass[e.class_id]    || []).push(e);
});
allSubjects.forEach(s => {
  (subjectsByClass[s.class_id] = subjectsByClass[s.class_id] || []).push(s);
});

// ── Date ranges (2026) ────────────────────────────────────────────────────────
// Full school year Jan–May 2026 (gives rich data for charts)
const fullYearDays = schoolDays('2026-01-06', '2026-05-07');

// Past 30 calendar days up to today 2026-05-08 (school days only)
const past30Days   = schoolDays('2026-04-08', '2026-05-08');

// Today
const today = '2026-05-08';

console.log(`📅 Full year school days (Jan–May 2026) : ${fullYearDays.length}`);
console.log(`📅 Past 30 days school days             : ${past30Days.length}`);

// Combine — unique days
const allDaysSet = new Set([...fullYearDays, ...past30Days, today]);
const allDays    = [...allDaysSet].sort();
console.log(`📅 Total unique attendance days         : ${allDays.length}`);

// ── Fee months 2026 ───────────────────────────────────────────────────────────
const feeMonths = [
  { due: '2026-01-31', paid_base: '2026-01-20' },
  { due: '2026-02-28', paid_base: '2026-02-18' },
  { due: '2026-03-31', paid_base: '2026-03-22' },
  { due: '2026-04-30', paid_base: '2026-04-19' },
  { due: '2026-05-31', paid_base: '2026-05-10' },
  { due: '2026-06-30', paid_base: null },          // future – pending/overdue
];

// ── Prepared statements ───────────────────────────────────────────────────────
const insertAtt = db.prepare(`
  INSERT OR REPLACE INTO attendance (student_id, subject_id, date, status, marked_by)
  VALUES (?, ?, ?, ?, 2)
`);

const upsertMark = db.prepare(`
  INSERT OR REPLACE INTO marks (student_id, exam_id, marks_obtained, grade)
  VALUES (?, ?, ?, ?)
`);

const insertFee = db.prepare(`
  INSERT INTO fees
    (student_id, fee_type_id, amount, paid_amount, due_date, paid_date, status, payment_method)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

// ── Seed ─────────────────────────────────────────────────────────────────────
let attCount = 0, feeCount = 0, markCount = 0;

const seed = db.transaction(() => {
  for (const student of allStudents) {
    const subjects = subjectsByClass[student.class_id] || [];
    const exams    = examsByClass[student.class_id]    || [];

    // ── ATTENDANCE ────────────────────────────────────────────────────────
    for (const subj of subjects) {
      for (const day of allDays) {
        // Today: higher present rate so dashboard looks good
        const status = day === today
          ? (Math.random() < 0.88 ? 'present' : 'absent')
          : randStatus();
        insertAtt.run(student.id, subj.id, day, status);
        attCount++;
      }
    }

    // ── MARKS (refresh with new random scores) ────────────────────────────
    for (const exam of exams) {
      const obtained = randInt(
        exam.max_marks <= 50 ? 22 : 42,
        Math.floor(exam.max_marks * 0.98)
      );
      upsertMark.run(student.id, exam.id, obtained, calcGrade(obtained, exam.max_marks));
      markCount++;
    }

    // ── FEES (2026) ───────────────────────────────────────────────────────
    for (const month of feeMonths) {
      const isPast   = month.due <= today;
      const isFuture = month.due > today;

      let status, paid, paidDate, method;

      if (isFuture) {
        // Future months: mostly pending
        status   = Math.random() < 0.15 ? 'paid' : 'pending';
        paid     = status === 'paid' ? 5000 : 0;
        paidDate = status === 'paid' ? month.paid_base : null;
        method   = status === 'paid' ? randPayMethod() : null;
      } else {
        const r = Math.random();
        if (r < 0.62) {
          status = 'paid'; paid = 5000;
          paidDate = month.paid_base; method = randPayMethod();
        } else if (r < 0.76) {
          status = 'partial';
          paid = [1000,2000,2500,3000,3500][randInt(0,4)];
          paidDate = null; method = randPayMethod();
        } else if (r < 0.88) {
          status = 'pending'; paid = 0; paidDate = null; method = null;
        } else {
          status = 'overdue'; paid = 0; paidDate = null; method = null;
        }
      }
      insertFee.run(student.id, 1, 5000, paid, month.due, paidDate, status, method);
      feeCount++;
    }

    // Library fee
    {
      const paid   = Math.random() < 0.72 ? 500 : 0;
      const status = paid ? 'paid' : 'pending';
      insertFee.run(student.id, 2, 500, paid, '2026-01-31',
        paid ? '2026-01-22' : null, status, paid ? randPayMethod() : null);
      feeCount++;
    }

    // Sports fee
    {
      const paid   = Math.random() < 0.68 ? 300 : 0;
      const status = paid ? 'paid' : 'pending';
      insertFee.run(student.id, 3, 300, paid, '2026-02-28',
        paid ? '2026-02-10' : null, status, paid ? randPayMethod() : null);
      feeCount++;
    }
  }
});

seed();

// ── Verify ────────────────────────────────────────────────────────────────────
const totalAtt  = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const totalFees = db.prepare('SELECT COUNT(*) AS c FROM fees').get().c;
const totalMarks = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;

const feeSummary = db.prepare(
  'SELECT SUM(paid_amount) AS col, SUM(amount-paid_amount) AS pen FROM fees'
).get();

const todayAtt = db.prepare(
  `SELECT COUNT(*) AS total,
          SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present
   FROM attendance WHERE date=?`
).get(today);

const past30Summary = db.prepare(
  `SELECT date,
          SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
          SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent
   FROM attendance
   WHERE date >= date('2026-05-08','-30 days')
   GROUP BY date ORDER BY date`
).all();

const feeByMonth = db.prepare(
  `SELECT strftime('%Y-%m', paid_date) AS month, SUM(paid_amount) AS collected
   FROM fees WHERE paid_date IS NOT NULL
   GROUP BY month ORDER BY month`
).all();

const grades = db.prepare(
  "SELECT grade, COUNT(*) AS cnt FROM marks GROUP BY grade ORDER BY grade"
).all();

console.log('\n✅ 2026 data seeded successfully!\n');
console.log(`📊 Totals:`);
console.log(`   Attendance records : ${totalAtt.toLocaleString()}`);
console.log(`   Fee records        : ${totalFees.toLocaleString()}`);
console.log(`   Mark records       : ${totalMarks.toLocaleString()}`);
console.log(`\n💰 Fee summary:`);
console.log(`   Collected : ₹${Number(feeSummary.col||0).toLocaleString()}`);
console.log(`   Pending   : ₹${Number(feeSummary.pen||0).toLocaleString()}`);
console.log(`\n📅 Today (${today}): ${todayAtt.present} present / ${todayAtt.total} total`);
console.log(`\n📈 Past 30 days attendance (${past30Summary.length} days):`);
past30Summary.forEach(d => console.log(`   ${d.date}  present=${d.present}  absent=${d.absent}`));
console.log(`\n💵 Monthly fee collection (2026):`);
feeByMonth.forEach(m => console.log(`   ${m.month}: ₹${Number(m.collected).toLocaleString()}`));
console.log(`\n🎓 Grade distribution:`);
grades.forEach(g => console.log(`   ${g.grade.padEnd(3)}: ${g.cnt}`));

db.close();
