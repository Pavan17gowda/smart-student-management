/**
 * Consolidate all students into a single "Grade 10" class (no sections).
 * - Keep class id=1, rename to "Grade 10" with section=""
 * - Delete classes 2,5,6,7,8
 * - Move all students to class_id=1
 * - Merge all subjects into 6 unique subjects for class_id=1
 * - Merge all exams into 2 per subject (Midterm + Final) for class_id=1
 * - Rebuild marks, attendance, fees
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = OFF'); // disable temporarily for restructuring

function schoolDays(s, e) {
  const days = [], cur = new Date(s + 'T00:00:00'), end = new Date(e + 'T00:00:00');
  while (cur <= end) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6) days.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 0x100000000; };
}
function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function calcGrade(o, m) {
  const p = (o/m)*100;
  if (p>=90) return 'A+'; if (p>=80) return 'A'; if (p>=70) return 'B';
  if (p>=60) return 'C';  if (p>=50) return 'D'; return 'F';
}
function randPay(rand) { return ['cash','bank_transfer','online','cheque'][Math.floor(rand()*4)]; }

const TODAY   = new Date().toISOString().slice(0, 10);
const allDays = schoolDays('2026-01-06', TODAY);

console.log(`\nToday: ${TODAY}  |  School days: ${allDays.length}`);

// ── Step 1: Update class id=1 to plain "Grade 10" ────────────────────────────
console.log('\n📚 Updating class to "Grade 10"…');
db.prepare("UPDATE classes SET name='Grade 10', section='' WHERE id=1").run();

// ── Step 2: Move ALL students to class_id=1 ──────────────────────────────────
console.log('👥 Moving all students to Grade 10…');
db.prepare('UPDATE students SET class_id=1 WHERE is_active=1').run();

// ── Step 3: Delete old classes (2,5,6,7,8) ───────────────────────────────────
console.log('🗑  Removing old classes…');
db.prepare('DELETE FROM classes WHERE id IN (2,5,6,7,8)').run();

// ── Step 4: Clear and recreate subjects for class_id=1 only ──────────────────
console.log('📖 Recreating 6 subjects for Grade 10…');
db.prepare('DELETE FROM marks').run();
db.prepare('DELETE FROM attendance').run();
db.prepare('DELETE FROM exams').run();
db.prepare('DELETE FROM subjects').run();

const SUBJECT_NAMES = ['Kannada','English','Hindi','Science','Mathematics','Social'];
const teachers = db.prepare("SELECT id FROM users WHERE role='teacher' AND is_active=1 ORDER BY id").all();

const insertSubj = db.prepare('INSERT INTO subjects (name,code,class_id,teacher_id) VALUES (?,?,1,?)');
const subjectIds = {};
SUBJECT_NAMES.forEach((name, i) => {
  const tid = teachers[i % teachers.length].id;
  const r   = insertSubj.run(name, name.toUpperCase().slice(0,3), tid);
  subjectIds[name] = r.lastInsertRowid;
});
console.log('   Subjects:', Object.entries(subjectIds).map(([n,id]) => `${n}(${id})`).join(', '));

// ── Step 5: Create 2 exams per subject ───────────────────────────────────────
console.log('📝 Creating Midterm + Final exams for each subject…');
const insertExam = db.prepare(
  'INSERT INTO exams (name,exam_type,class_id,subject_id,exam_date,max_marks) VALUES (?,?,1,?,?,100)'
);
const examIds = {}; // subjectName → { midterm: id, final: id }
SUBJECT_NAMES.forEach(name => {
  const sid = subjectIds[name];
  const mid = insertExam.run('Midterm Exam', 'midterm', sid, '2026-03-15');
  const fin = insertExam.run('Final Exam',   'final',   sid, '2026-05-20');
  examIds[name] = { midterm: mid.lastInsertRowid, final: fin.lastInsertRowid };
});

// ── Step 6: Load all 55 students ─────────────────────────────────────────────
const students = db.prepare('SELECT id FROM students WHERE is_active=1 ORDER BY roll_number').all();
console.log(`\n👥 Students: ${students.length}`);

// ── Step 7: Seed marks for all 55 students × 12 exams ────────────────────────
console.log('🎓 Seeding marks…');
const insMark = db.prepare('INSERT INTO marks (student_id,exam_id,marks_obtained,grade) VALUES (?,?,?,?)');

db.transaction(() => {
  students.forEach((st, si) => {
    SUBJECT_NAMES.forEach((name, ni) => {
      const rand = seededRand(si * 37 + ni * 113 + 5001);
      // Midterm: 40–85
      const midM = 40 + Math.floor(rand() * 46);
      insMark.run(st.id, examIds[name].midterm, midM, calcGrade(midM, 100));
      // Final: 45–98 (slightly better)
      const finM = 45 + Math.floor(rand() * 54);
      insMark.run(st.id, examIds[name].final, finM, calcGrade(finM, 100));
    });
  });
})();

// ── Step 8: Seed attendance (varied, total=330 per day) ───────────────────────
console.log('📅 Seeding attendance (330/day, varied)…');
// 55 students × 6 subjects = 330 pairs
const pairs = [];
students.forEach(st => {
  SUBJECT_NAMES.forEach(name => pairs.push({ student_id: st.id, subject_id: subjectIds[name] }));
});

const insAtt = db.prepare('INSERT INTO attendance (student_id,subject_id,date,status,marked_by) VALUES (?,?,?,?,2)');

db.transaction(() => {
  allDays.forEach((day, idx) => {
    const rand    = seededRand(idx * 7919 + 12345);
    const dow     = new Date(day + 'T00:00:00').getDay();
    const isMon   = dow === 1, isFri = dow === 5;
    const base    = isMon ? 215 : isFri ? 220 : 230;
    const present = base + Math.floor(rand() * 40);
    const late    = 10  + Math.floor(rand() * 35);
    const absent  = 330 - present - late;

    const statuses = shuffle([
      ...Array(present).fill('present'),
      ...Array(late).fill('late'),
      ...Array(Math.max(absent,0)).fill('absent'),
    ], seededRand(idx * 3571 + 99991));

    pairs.forEach((p, i) => insAtt.run(p.student_id, p.subject_id, day, statuses[i] || 'absent'));
  });
})();

// ── Step 9: Seed fees ─────────────────────────────────────────────────────────
console.log('💰 Seeding fees…');
db.prepare('DELETE FROM fees').run();

const MONTHS = [
  { due:'2026-01-31', base:'2026-01-', fullRate:0.85, partialRate:0.08 },
  { due:'2026-02-28', base:'2026-02-', fullRate:0.60, partialRate:0.12 },
  { due:'2026-03-31', base:'2026-03-', fullRate:0.45, partialRate:0.15 },
  { due:'2026-04-30', base:'2026-04-', fullRate:0.70, partialRate:0.10 },
  { due:'2026-05-31', base:'2026-05-', fullRate:0.20, partialRate:0.08 },
  { due:'2026-06-30', base:null,       fullRate:0.00, partialRate:0.00 },
];
const PARTIAL = [500,1000,1500,2000,2500,3000,3500,4000];
const insFee  = db.prepare('INSERT INTO fees (student_id,fee_type_id,amount,paid_amount,due_date,paid_date,status,payment_method) VALUES (?,?,?,?,?,?,?,?)');

db.transaction(() => {
  students.forEach((st, si) => {
    MONTHS.forEach((month, mi) => {
      const rand = seededRand(si*31+mi*997+42);
      const r    = rand();
      const isFuture = month.due > TODAY;
      let status, paid, paidDate, method;
      if (isFuture || month.fullRate===0) {
        status='pending'; paid=0; paidDate=null; method=null;
      } else if (r < month.fullRate) {
        const day = 5+Math.floor(rand()*20);
        status='paid'; paid=5000; paidDate=month.base+String(day).padStart(2,'0'); method=randPay(rand);
      } else if (r < month.fullRate+month.partialRate) {
        status='partial'; paid=PARTIAL[Math.floor(rand()*PARTIAL.length)]; paidDate=null; method=randPay(rand);
      } else if (r < month.fullRate+month.partialRate+0.05) {
        status='overdue'; paid=0; paidDate=null; method=null;
      } else {
        status='pending'; paid=0; paidDate=null; method=null;
      }
      insFee.run(st.id,1,5000,paid,month.due,paidDate,status,method);
    });
    // Library
    { const rand=seededRand(si*13+7777); const r=rand(); const p=r<0.72?500:r<0.85?250:0; const st2=p===500?'paid':p===250?'partial':'pending';
      insFee.run(st.id,2,500,p,'2026-01-31',p?'2026-01-22':null,st2,p?randPay(rand):null); }
    // Sports
    { const rand=seededRand(si*17+8888); const p=rand()<0.68?300:0; const st2=p?'paid':'pending';
      insFee.run(st.id,3,300,p,'2026-02-28',p?'2026-02-10':null,st2,p?randPay(rand):null); }
  });
})();

// ── Re-enable FK ──────────────────────────────────────────────────────────────
db.pragma('foreign_keys = ON');

// ── Summary ───────────────────────────────────────────────────────────────────
const classes   = db.prepare('SELECT id,name,section FROM classes ORDER BY id').all();
const totStudents = db.prepare('SELECT COUNT(*) AS c FROM students WHERE is_active=1').get().c;
const totMarks    = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;
const totAtt      = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
const totFees     = db.prepare('SELECT COUNT(*) AS c FROM fees').get().c;
const todayRow    = db.prepare("SELECT COUNT(*) AS t, SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS p FROM attendance WHERE date=?").get(TODAY);
const feeSum      = db.prepare('SELECT SUM(paid_amount) AS col, SUM(amount-paid_amount) AS pen FROM fees').get();

console.log('\n' + '═'.repeat(50));
console.log('✅  CONSOLIDATION COMPLETE');
console.log('═'.repeat(50));
console.log(`\n🏫 Classes:`);
classes.forEach(c => console.log(`   id=${c.id} "${c.name}" section="${c.section}"`));
console.log(`\n👥 Students     : ${totStudents} (all in Grade 10)`);
console.log(`📝 Mark records : ${totMarks} (55 × 12 = 660)`);
console.log(`📅 Attendance   : ${totAtt.toLocaleString()} records`);
console.log(`   Today        : ${todayRow.p}/${todayRow.t}`);
console.log(`💰 Fee records  : ${totFees}`);
console.log(`   Collected    : ₹${Number(feeSum.col||0).toLocaleString()}`);
console.log(`   Pending      : ₹${Number(feeSum.pen||0).toLocaleString()}`);

db.close();
