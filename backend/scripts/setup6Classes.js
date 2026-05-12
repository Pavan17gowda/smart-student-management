/**
 * - Add 4 teachers (total = 6)
 * - Add 4 classes: 10C, 10D, 10E, 10F (total = 6)
 * - Distribute 55 students evenly across 6 classes (~9-10 each)
 * - Rebuild attendance with ONE record per student per day (no subject grouping)
 *   so "Today" shows X/55 not X/165
 * - Rebuild marks and fees
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const Database = require('better-sqlite3');
const bcrypt   = require('bcryptjs');
const path     = require('path');

const DB_PATH = path.join(__dirname, '../data/sms.db');
const db      = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

// ── Helpers ───────────────────────────────────────────────────────────────────
function calcGrade(o, m) {
  const p = (o/m)*100;
  if (p>=90) return 'A+'; if (p>=80) return 'A'; if (p>=70) return 'B';
  if (p>=60) return 'C';  if (p>=50) return 'D'; return 'F';
}
function ri(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
function randStatus(){
  const r=Math.random();
  if(r<0.80) return 'present'; if(r<0.92) return 'absent';
  if(r<0.98) return 'late';    return 'excused';
}
function randPay(){ return ['cash','bank_transfer','online','cheque'][ri(0,3)]; }
function schoolDays(s,e){
  const days=[]; const cur=new Date(s+'T00:00:00'); const end=new Date(e+'T00:00:00');
  while(cur<=end){ if(cur.getDay()!==0&&cur.getDay()!==6) days.push(cur.toISOString().slice(0,10)); cur.setDate(cur.getDate()+1); }
  return days;
}

const TODAY = '2026-05-08';
const allDays = schoolDays('2026-01-06','2026-05-08'); // 90 school days

// ── Step 1: Add 4 more teachers ───────────────────────────────────────────────
console.log('\n👩‍🏫 Adding 4 more teachers…');
const teacherHash = bcrypt.hashSync('Teacher@123', 10);
const insertUser = db.prepare(
  'INSERT OR IGNORE INTO users (name,email,password,role) VALUES (?,?,?,?)'
);
const newTeachers = [
  ['Sarah Connor',  'sarah@school.com',   teacherHash, 'teacher'],
  ['David Kumar',   'david@school.com',   teacherHash, 'teacher'],
  ['Priya Sharma',  'priya@school.com',   teacherHash, 'teacher'],
  ['James Wilson',  'james@school.com',   teacherHash, 'teacher'],
];
newTeachers.forEach(t => insertUser.run(...t));

const allTeachers = db.prepare("SELECT id FROM users WHERE role='teacher' AND is_active=1 ORDER BY id").all();
console.log(`   Total teachers now: ${allTeachers.length}`);

// ── Step 2: Add 4 more classes ────────────────────────────────────────────────
console.log('\n🏫 Adding 4 more classes…');
const insertClass = db.prepare('INSERT OR IGNORE INTO classes (name,section,teacher_id) VALUES (?,?,?)');
const sections = ['C','D','E','F'];
sections.forEach((sec, i) => {
  const teacher = allTeachers[i+2] || allTeachers[i % allTeachers.length];
  insertClass.run('Grade 10', sec, teacher.id);
});

const allClasses = db.prepare('SELECT id,name,section FROM classes ORDER BY id').all();
console.log(`   Total classes now: ${allClasses.length}`);
allClasses.forEach(c => console.log(`   id=${c.id} ${c.name} ${c.section}`));

// ── Step 3: Ensure each class has subjects & exams ────────────────────────────
console.log('\n📚 Setting up subjects and exams for all 6 classes…');

// Source subjects from class 1
const srcSubjects = db.prepare('SELECT * FROM subjects WHERE class_id=1').all();
const srcExams    = db.prepare('SELECT * FROM exams WHERE class_id=1').all();

const insertSubj = db.prepare('INSERT OR IGNORE INTO subjects (name,code,class_id,teacher_id) VALUES (?,?,?,?)');
const insertExam = db.prepare('INSERT OR IGNORE INTO exams (name,exam_type,class_id,subject_id,exam_date,max_marks) VALUES (?,?,?,?,?,?)');

for (const cls of allClasses) {
  if (cls.id === 1) continue; // already has subjects
  const teacher = allTeachers.find(t => t.id) || allTeachers[0];

  for (const subj of srcSubjects) {
    const code = subj.code.replace(/_B$/, '') + '_' + cls.section;
    insertSubj.run(subj.name, code, cls.id, teacher.id);
  }

  // Get the newly inserted subjects for this class
  const clsSubjects = db.prepare('SELECT id FROM subjects WHERE class_id=?').all(cls.id);
  for (let i = 0; i < srcExams.length; i++) {
    const exam = srcExams[i];
    const subjId = clsSubjects[i % clsSubjects.length]?.id || clsSubjects[0]?.id;
    insertExam.run(exam.name, exam.exam_type, cls.id, subjId, exam.exam_date, exam.max_marks);
  }
}

// ── Step 4: Distribute 55 students across 6 classes ──────────────────────────
console.log('\n👥 Distributing 55 students across 6 classes…');
const allStudents = db.prepare('SELECT id FROM students WHERE is_active=1 ORDER BY roll_number').all();
const updateClass = db.prepare('UPDATE students SET class_id=? WHERE id=?');

const distribute = db.transaction(() => {
  allStudents.forEach((s, i) => {
    const cls = allClasses[i % allClasses.length];
    updateClass.run(cls.id, s.id);
  });
});
distribute();

// Verify distribution
const dist = db.prepare(
  `SELECT c.name||' '||c.section AS cls, COUNT(s.id) AS cnt
   FROM students s JOIN classes c ON s.class_id=c.id
   WHERE s.is_active=1 GROUP BY c.id ORDER BY c.id`
).all();
dist.forEach(r => console.log(`   ${r.cls}: ${r.cnt} students`));

// ── Step 5: Rebuild attendance — ONE record per student per day ───────────────
console.log('\n🗑  Clearing attendance, marks, fees…');
db.prepare('DELETE FROM attendance').run();
db.prepare('DELETE FROM marks').run();
db.prepare('DELETE FROM fees').run();

// Build subject map per class (use first subject only → 1 record per student per day)
const firstSubjectByClass = {};
allClasses.forEach(cls => {
  const subj = db.prepare('SELECT id FROM subjects WHERE class_id=? LIMIT 1').get(cls.id);
  firstSubjectByClass[cls.id] = subj ? subj.id : null;
});

// Build exam list per class
const examsByClass = {};
allClasses.forEach(cls => {
  examsByClass[cls.id] = db.prepare('SELECT id,max_marks FROM exams WHERE class_id=?').all(cls.id);
});

const feeMonths = [
  { due:'2026-01-31', paid_base:'2026-01-20' },
  { due:'2026-02-28', paid_base:'2026-02-18' },
  { due:'2026-03-31', paid_base:'2026-03-22' },
  { due:'2026-04-30', paid_base:'2026-04-19' },
  { due:'2026-05-31', paid_base:null },
  { due:'2026-06-30', paid_base:null },
];

const insAtt  = db.prepare('INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)');
const insMark = db.prepare('INSERT OR REPLACE INTO marks (student_id,exam_id,marks_obtained,grade) VALUES (?,?,?,?)');
const insFee  = db.prepare('INSERT INTO fees (student_id,fee_type_id,amount,paid_amount,due_date,paid_date,status,payment_method) VALUES (?,?,?,?,?,?,?,?)');

const updatedStudents = db.prepare('SELECT id,class_id FROM students WHERE is_active=1 ORDER BY roll_number').all();

console.log('🌱 Seeding data for all 55 students…');

const seedAll = db.transaction(() => {
  for (const student of updatedStudents) {
    const subjId = firstSubjectByClass[student.class_id];
    const exams  = examsByClass[student.class_id] || [];

    // ATTENDANCE — 1 record per student per day
    for (const day of allDays) {
      const status = day === TODAY
        ? (Math.random() < 0.88 ? 'present' : 'absent')
        : randStatus();
      insAtt.run(student.id, subjId, day, status);
    }

    // MARKS
    for (const exam of exams) {
      const obtained = ri(exam.max_marks<=50 ? 22 : 42, Math.floor(exam.max_marks*0.98));
      insMark.run(student.id, exam.id, obtained, calcGrade(obtained, exam.max_marks));
    }

    // FEES — tuition 6 months
    for (const month of feeMonths) {
      const isFuture = month.due > TODAY;
      let status, paid, paidDate, method;
      if (isFuture) {
        status='pending'; paid=0; paidDate=null; method=null;
      } else {
        const r=Math.random();
        if(r<0.62)      { status='paid';    paid=5000; paidDate=month.paid_base; method=randPay(); }
        else if(r<0.76) { status='partial'; paid=[1000,2000,2500,3000,3500][ri(0,4)]; paidDate=null; method=randPay(); }
        else if(r<0.88) { status='pending'; paid=0; paidDate=null; method=null; }
        else            { status='overdue'; paid=0; paidDate=null; method=null; }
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
});
seedAll();

// ── Summary ───────────────────────────────────────────────────────────────────
const totAtt   = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const totMarks = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;
const totFees  = db.prepare('SELECT COUNT(*) AS c FROM fees').get().c;
const feeSum   = db.prepare('SELECT SUM(paid_amount) AS col, SUM(amount-paid_amount) AS pen FROM fees').get();
const todayRow = db.prepare(
  "SELECT COUNT(*) AS t, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?"
).get(TODAY);
const teachers = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role='teacher' AND is_active=1").get().c;
const classes  = db.prepare('SELECT COUNT(*) AS c FROM classes').get().c;

console.log('\n✅ Done!\n');
console.log(`👩‍🏫 Total teachers : ${teachers}`);
console.log(`🏫 Total classes  : ${classes}`);
console.log(`👥 Total students : ${updatedStudents.length}`);
console.log(`📅 Today (${TODAY}): ${todayRow.p} present / ${todayRow.t} total`);
console.log(`📊 Attendance records : ${totAtt.toLocaleString()}`);
console.log(`🎓 Mark records       : ${totMarks}`);
console.log(`💰 Fee records        : ${totFees}`);
console.log(`   Collected : ₹${Number(feeSum.col||0).toLocaleString()}`);
console.log(`   Pending   : ₹${Number(feeSum.pen||0).toLocaleString()}`);

db.close();
