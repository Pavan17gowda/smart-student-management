/**
 * Full reset of subjects, exams and marks:
 *  - 6 subjects: Kannada, English, Hindi, Science, Mathematics, Social
 *  - 2 exams per subject per class: Midterm + Final (100 marks each)
 *  - All 55 students write all 12 exams (6 subjects × 2 exams)
 *  - Rebuild attendance (1 record per student per day, subject = their class subject)
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

// ── Helpers ───────────────────────────────────────────────────────────────────
function calcGrade(o, m) {
  const p = (o / m) * 100;
  if (p >= 90) return 'A+'; if (p >= 80) return 'A'; if (p >= 70) return 'B';
  if (p >= 60) return 'C';  if (p >= 50) return 'D'; return 'F';
}
function ri(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randStatus() {
  const r = Math.random();
  if (r < 0.80) return 'present'; if (r < 0.92) return 'absent';
  if (r < 0.98) return 'late';    return 'excused';
}
function randPay() { return ['cash','bank_transfer','online','cheque'][ri(0,3)]; }
function schoolDays(s, e) {
  const days = [], cur = new Date(s + 'T00:00:00'), end = new Date(e + 'T00:00:00');
  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6) days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const TODAY   = new Date().toISOString().slice(0, 10); // 2026-05-08
const allDays = schoolDays('2026-01-06', TODAY);
console.log(`\nToday: ${TODAY}  |  School days: ${allDays.length}`);

// ── Load reference data ───────────────────────────────────────────────────────
const allClasses  = db.prepare('SELECT id, name, section FROM classes ORDER BY id').all();
const allStudents = db.prepare('SELECT id, class_id FROM students WHERE is_active=1 ORDER BY roll_number').all();
const allTeachers = db.prepare("SELECT id FROM users WHERE role='teacher' AND is_active=1 ORDER BY id").all();

console.log(`Classes: ${allClasses.length}  |  Students: ${allStudents.length}  |  Teachers: ${allTeachers.length}`);

// ── Step 1: Wipe old subjects, exams, marks, attendance ──────────────────────
console.log('\n🗑  Clearing subjects, exams, marks, attendance…');
db.prepare('DELETE FROM marks').run();
db.prepare('DELETE FROM attendance').run();
db.prepare('DELETE FROM exams').run();
db.prepare('DELETE FROM subjects').run();

// ── Step 2: Create 6 subjects for EACH of the 6 classes ──────────────────────
const SUBJECTS = [
  { name: 'Kannada',     code: 'KAN' },
  { name: 'English',     code: 'ENG' },
  { name: 'Hindi',       code: 'HIN' },
  { name: 'Science',     code: 'SCI' },
  { name: 'Mathematics', code: 'MAT' },
  { name: 'Social',      code: 'SOC' },
];

const insertSubj = db.prepare(
  'INSERT INTO subjects (name, code, class_id, teacher_id) VALUES (?,?,?,?)'
);

// Map: classId → { subjectName → subjectId }
const subjectIdMap = {};

console.log('\n📚 Creating 6 subjects for each class…');
db.transaction(() => {
  allClasses.forEach((cls, ci) => {
    subjectIdMap[cls.id] = {};
    SUBJECTS.forEach((subj, si) => {
      const teacherId = allTeachers[(ci * SUBJECTS.length + si) % allTeachers.length].id;
      const code      = `${subj.code}_${cls.section}`;
      const result    = insertSubj.run(subj.name, code, cls.id, teacherId);
      subjectIdMap[cls.id][subj.name] = result.lastInsertRowid;
    });
  });
})();

const totalSubjects = db.prepare('SELECT COUNT(*) AS c FROM subjects').get().c;
console.log(`   Total subjects created: ${totalSubjects} (${allClasses.length} classes × 6 subjects)`);

// ── Step 3: Create 2 exams per subject per class (Midterm + Final, 100 marks) ─
const EXAMS = [
  { name: 'Midterm Exam', type: 'midterm', date: '2026-03-15' },
  { name: 'Final Exam',   type: 'final',   date: '2026-05-20' },
];

const insertExam = db.prepare(
  'INSERT INTO exams (name, exam_type, class_id, subject_id, exam_date, max_marks) VALUES (?,?,?,?,?,100)'
);

// Map: classId → [ { examId, subjectName, examType } ]
const examList = {}; // classId → array of { id, subjectName }

console.log('\n📝 Creating 2 exams per subject per class…');
db.transaction(() => {
  allClasses.forEach(cls => {
    examList[cls.id] = [];
    SUBJECTS.forEach(subj => {
      const subjId = subjectIdMap[cls.id][subj.name];
      EXAMS.forEach(exam => {
        const result = insertExam.run(exam.name, exam.type, cls.id, subjId, exam.date);
        examList[cls.id].push({ id: result.lastInsertRowid, subjectName: subj.name, examType: exam.type });
      });
    });
  });
})();

const totalExams = db.prepare('SELECT COUNT(*) AS c FROM exams').get().c;
console.log(`   Total exams created: ${totalExams} (${allClasses.length} classes × 6 subjects × 2 exams)`);

// ── Step 4: Insert marks for ALL 55 students for ALL 12 exams ─────────────────
console.log('\n🎓 Inserting marks for all 55 students × 12 exams each…');

const insMark = db.prepare(
  'INSERT OR REPLACE INTO marks (student_id, exam_id, marks_obtained, grade) VALUES (?,?,?,?)'
);

// Realistic marks: Final exam slightly higher than Midterm on average
db.transaction(() => {
  for (const student of allStudents) {
    const exams = examList[student.class_id] || [];
    for (const exam of exams) {
      // Midterm: 40–85, Final: 45–98 (students improve)
      const minM = exam.examType === 'midterm' ? 40 : 45;
      const maxM = exam.examType === 'midterm' ? 85 : 98;
      const obtained = ri(minM, maxM);
      insMark.run(student.id, exam.id, obtained, calcGrade(obtained, 100));
    }
  }
})();

const totalMarks = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;
console.log(`   Total mark records: ${totalMarks} (55 students × 12 exams = 660 expected)`);

// ── Step 5: Rebuild attendance (1 record per student per day) ─────────────────
console.log('\n📅 Rebuilding attendance (1 record per student per day)…');

// Use first subject of each class for attendance
const firstSubjByClass = {};
allClasses.forEach(cls => {
  firstSubjByClass[cls.id] = subjectIdMap[cls.id]['Kannada'];
});

const insAtt = db.prepare(
  'INSERT OR REPLACE INTO attendance (student_id, subject_id, date, status, marked_by) VALUES (?,?,?,?,2)'
);

db.transaction(() => {
  for (const student of allStudents) {
    const subjId = firstSubjByClass[student.class_id];
    for (const day of allDays) {
      const status = day === TODAY
        ? (Math.random() < 0.88 ? 'present' : 'absent')
        : randStatus();
      insAtt.run(student.id, subjId, day, status);
    }
  }
})();

const totalAtt = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const todayRow = db.prepare(
  "SELECT COUNT(*) AS t, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?"
).get(TODAY);
console.log(`   Total attendance records: ${totalAtt.toLocaleString()}`);
console.log(`   Today (${TODAY}): ${todayRow.p} present / ${todayRow.t} total`);

// ── Step 6: Rebuild fees ──────────────────────────────────────────────────────
console.log('\n💰 Rebuilding fees…');
db.prepare('DELETE FROM fees').run();

const feeMonths = [
  { due:'2026-01-31', paid_base:'2026-01-20' },
  { due:'2026-02-28', paid_base:'2026-02-18' },
  { due:'2026-03-31', paid_base:'2026-03-22' },
  { due:'2026-04-30', paid_base:'2026-04-19' },
  { due:'2026-05-31', paid_base:null },
  { due:'2026-06-30', paid_base:null },
];

const insFee = db.prepare(
  'INSERT INTO fees (student_id,fee_type_id,amount,paid_amount,due_date,paid_date,status,payment_method) VALUES (?,?,?,?,?,?,?,?)'
);

db.transaction(() => {
  for (const student of allStudents) {
    for (const month of feeMonths) {
      const isFuture = month.due > TODAY;
      let status, paid, paidDate, method;
      if (isFuture) {
        status='pending'; paid=0; paidDate=null; method=null;
      } else {
        const r = Math.random();
        if (r < 0.62)      { status='paid';    paid=5000; paidDate=month.paid_base; method=randPay(); }
        else if (r < 0.76) { status='partial'; paid=[1000,2000,2500,3000,3500][ri(0,4)]; paidDate=null; method=randPay(); }
        else if (r < 0.88) { status='pending'; paid=0; paidDate=null; method=null; }
        else               { status='overdue'; paid=0; paidDate=null; method=null; }
      }
      insFee.run(student.id, 1, 5000, paid, month.due, paidDate, status, method);
    }
    // Library fee
    { const p=Math.random()<0.72?500:0; const st=p?'paid':'pending';
      insFee.run(student.id,2,500,p,'2026-01-31',p?'2026-01-22':null,st,p?randPay():null); }
    // Sports fee
    { const p=Math.random()<0.68?300:0; const st=p?'paid':'pending';
      insFee.run(student.id,3,300,p,'2026-02-28',p?'2026-02-10':null,st,p?randPay():null); }
  }
})();

const totalFees = db.prepare('SELECT COUNT(*) AS c FROM fees').get().c;
const feeSum    = db.prepare('SELECT SUM(paid_amount) AS col, SUM(amount-paid_amount) AS pen FROM fees').get();

// ── Final summary ─────────────────────────────────────────────────────────────
const gradeBreakdown = db.prepare(
  "SELECT grade, COUNT(*) AS cnt FROM marks GROUP BY grade ORDER BY grade"
).all();

const subjectBreakdown = db.prepare(
  `SELECT s.name, COUNT(m.id) AS mark_count,
          ROUND(AVG(m.marks_obtained),1) AS avg_marks
   FROM marks m JOIN exams e ON m.exam_id=e.id JOIN subjects s ON e.subject_id=s.id
   GROUP BY s.name ORDER BY s.name`
).all();

console.log('\n' + '═'.repeat(55));
console.log('✅  SETUP COMPLETE');
console.log('═'.repeat(55));
console.log(`👩‍🏫 Teachers        : ${allTeachers.length}`);
console.log(`🏫 Classes         : ${allClasses.length}`);
console.log(`👥 Students        : ${allStudents.length}`);
console.log(`📚 Subjects        : ${totalSubjects} (6 per class)`);
console.log(`📝 Exams           : ${totalExams} (2 per subject per class)`);
console.log(`🎓 Mark records    : ${totalMarks} (55 × 12 = 660)`);
console.log(`📅 Attendance      : ${totalAtt.toLocaleString()} records`);
console.log(`   Today           : ${todayRow.p} present / ${todayRow.t} out of 55`);
console.log(`💰 Fee records     : ${totalFees}`);
console.log(`   Collected       : ₹${Number(feeSum.col||0).toLocaleString()}`);
console.log(`   Pending         : ₹${Number(feeSum.pen||0).toLocaleString()}`);
console.log('\n📊 Grade distribution (all exams):');
gradeBreakdown.forEach(g => console.log(`   ${g.grade.padEnd(3)}: ${g.cnt}`));
console.log('\n📖 Per-subject average marks:');
subjectBreakdown.forEach(s => console.log(`   ${s.name.padEnd(14)}: ${s.mark_count} records, avg ${s.avg_marks}`));

db.close();
