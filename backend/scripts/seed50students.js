/**
 * Seed 50 students into the SQLite database.
 * Run: node scripts/seed50students.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const Database = require('better-sqlite3');
const path     = require('path');
const bcrypt   = require('bcryptjs');

const DB_PATH = path.join(__dirname, '../data/sms.db');
const db      = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

// ── 50 students data ──────────────────────────────────────────────────────────
// class_id: 1=Grade10A, 2=Grade10B, 3=Grade11A, 4=Grade12A
const students = [
  // ── Grade 10 A (class_id=1) ─────────────────────────────────────────────
  { roll:'STU006', first:'Sophia',    last:'Williams',  dob:'2008-02-14', gender:'female', email:'sophia.williams@school.com',   phone:'555-1001', address:'12 Birch Lane',      class_id:1, guardian:'James Williams',   g_phone:'555-1000' },
  { roll:'STU007', first:'Liam',      last:'Anderson',  dob:'2008-07-22', gender:'male',   email:'liam.anderson@school.com',     phone:'555-1002', address:'34 Cedar Ave',       class_id:1, guardian:'Karen Anderson',    g_phone:'555-1003' },
  { roll:'STU008', first:'Olivia',    last:'Martinez',  dob:'2008-11-05', gender:'female', email:'olivia.martinez@school.com',   phone:'555-1004', address:'56 Daisy Rd',        class_id:1, guardian:'Carlos Martinez',   g_phone:'555-1005' },
  { roll:'STU009', first:'Noah',      last:'Thompson',  dob:'2008-03-18', gender:'male',   email:'noah.thompson@school.com',     phone:'555-1006', address:'78 Elm Court',       class_id:1, guardian:'Susan Thompson',    g_phone:'555-1007' },
  { roll:'STU010', first:'Emma',      last:'Garcia',    dob:'2008-09-30', gender:'female', email:'emma.garcia@school.com',       phone:'555-1008', address:'90 Fern Blvd',       class_id:1, guardian:'Miguel Garcia',     g_phone:'555-1009' },
  { roll:'STU011', first:'William',   last:'Jackson',   dob:'2008-01-12', gender:'male',   email:'william.jackson@school.com',   phone:'555-1010', address:'11 Grove St',        class_id:1, guardian:'Patricia Jackson',  g_phone:'555-1011' },
  { roll:'STU012', first:'Ava',       last:'White',     dob:'2008-06-25', gender:'female', email:'ava.white@school.com',         phone:'555-1012', address:'22 Hillside Dr',     class_id:1, guardian:'Robert White',      g_phone:'555-1013' },
  { roll:'STU013', first:'James',     last:'Harris',    dob:'2008-04-08', gender:'male',   email:'james.harris@school.com',      phone:'555-1014', address:'33 Ivy Lane',        class_id:1, guardian:'Linda Harris',      g_phone:'555-1015' },
  { roll:'STU014', first:'Isabella',  last:'Clark',     dob:'2008-12-19', gender:'female', email:'isabella.clark@school.com',    phone:'555-1016', address:'44 Jasmine Way',     class_id:1, guardian:'David Clark',       g_phone:'555-1017' },
  { roll:'STU015', first:'Oliver',    last:'Lewis',     dob:'2008-08-03', gender:'male',   email:'oliver.lewis@school.com',      phone:'555-1018', address:'55 Kestrel Rd',      class_id:1, guardian:'Mary Lewis',        g_phone:'555-1019' },
  { roll:'STU016', first:'Mia',       last:'Robinson',  dob:'2008-05-27', gender:'female', email:'mia.robinson@school.com',      phone:'555-1020', address:'66 Laurel Ave',      class_id:1, guardian:'Thomas Robinson',   g_phone:'555-1021' },
  { roll:'STU017', first:'Benjamin',  last:'Walker',    dob:'2008-10-14', gender:'male',   email:'benjamin.walker@school.com',   phone:'555-1022', address:'77 Maple Ct',        class_id:1, guardian:'Nancy Walker',      g_phone:'555-1023' },
  { roll:'STU018', first:'Charlotte', last:'Hall',      dob:'2008-02-28', gender:'female', email:'charlotte.hall@school.com',    phone:'555-1024', address:'88 Nightingale St',  class_id:1, guardian:'George Hall',       g_phone:'555-1025' },

  // ── Grade 10 B (class_id=2) ─────────────────────────────────────────────
  { roll:'STU019', first:'Elijah',    last:'Allen',     dob:'2008-07-07', gender:'male',   email:'elijah.allen@school.com',      phone:'555-2001', address:'10 Oak Park',        class_id:2, guardian:'Helen Allen',       g_phone:'555-2000' },
  { roll:'STU020', first:'Amelia',    last:'Young',     dob:'2008-03-21', gender:'female', email:'amelia.young@school.com',      phone:'555-2002', address:'20 Pine Ridge',      class_id:2, guardian:'Frank Young',       g_phone:'555-2003' },
  { roll:'STU021', first:'Lucas',     last:'Hernandez', dob:'2008-11-15', gender:'male',   email:'lucas.hernandez@school.com',   phone:'555-2004', address:'30 Quail Run',       class_id:2, guardian:'Rosa Hernandez',    g_phone:'555-2005' },
  { roll:'STU022', first:'Harper',    last:'King',      dob:'2008-01-29', gender:'female', email:'harper.king@school.com',       phone:'555-2006', address:'40 Rose Blvd',       class_id:2, guardian:'Edward King',       g_phone:'555-2007' },
  { roll:'STU023', first:'Mason',     last:'Wright',    dob:'2008-09-10', gender:'male',   email:'mason.wright@school.com',      phone:'555-2008', address:'50 Sunflower Dr',    class_id:2, guardian:'Dorothy Wright',    g_phone:'555-2009' },
  { roll:'STU024', first:'Evelyn',    last:'Scott',     dob:'2008-06-04', gender:'female', email:'evelyn.scott@school.com',      phone:'555-2010', address:'60 Tulip Lane',      class_id:2, guardian:'Walter Scott',      g_phone:'555-2011' },
  { roll:'STU025', first:'Logan',     last:'Torres',    dob:'2008-04-17', gender:'male',   email:'logan.torres@school.com',      phone:'555-2012', address:'70 Umbrella Way',    class_id:2, guardian:'Maria Torres',      g_phone:'555-2013' },
  { roll:'STU026', first:'Abigail',   last:'Nguyen',    dob:'2008-12-01', gender:'female', email:'abigail.nguyen@school.com',    phone:'555-2014', address:'80 Violet St',       class_id:2, guardian:'Minh Nguyen',       g_phone:'555-2015' },
  { roll:'STU027', first:'Ethan',     last:'Hill',      dob:'2008-08-23', gender:'male',   email:'ethan.hill@school.com',        phone:'555-2016', address:'90 Willow Ave',      class_id:2, guardian:'Betty Hill',        g_phone:'555-2017' },
  { roll:'STU028', first:'Emily',     last:'Flores',    dob:'2008-02-06', gender:'female', email:'emily.flores@school.com',      phone:'555-2018', address:'100 Xenia Ct',       class_id:2, guardian:'Juan Flores',       g_phone:'555-2019' },
  { roll:'STU029', first:'Aiden',     last:'Green',     dob:'2008-10-19', gender:'male',   email:'aiden.green@school.com',       phone:'555-2020', address:'110 Yarrow Rd',      class_id:2, guardian:'Sandra Green',      g_phone:'555-2021' },
  { roll:'STU030', first:'Elizabeth', last:'Adams',     dob:'2008-05-13', gender:'female', email:'elizabeth.adams@school.com',   phone:'555-2022', address:'120 Zinnia Blvd',    class_id:2, guardian:'Richard Adams',     g_phone:'555-2023' },
  { roll:'STU031', first:'Jackson',   last:'Nelson',    dob:'2008-07-31', gender:'male',   email:'jackson.nelson@school.com',    phone:'555-2024', address:'130 Acorn Lane',     class_id:2, guardian:'Ruth Nelson',       g_phone:'555-2025' },

  // ── Grade 11 A (class_id=3) ─────────────────────────────────────────────
  { roll:'STU032', first:'Scarlett',  last:'Carter',    dob:'2007-03-09', gender:'female', email:'scarlett.carter@school.com',   phone:'555-3001', address:'14 Bluebell Rd',     class_id:3, guardian:'Harold Carter',     g_phone:'555-3000' },
  { roll:'STU033', first:'Sebastian', last:'Mitchell',  dob:'2007-08-22', gender:'male',   email:'sebastian.mitchell@school.com',phone:'555-3002', address:'28 Clover St',       class_id:3, guardian:'Shirley Mitchell',  g_phone:'555-3003' },
  { roll:'STU034', first:'Victoria',  last:'Perez',     dob:'2007-01-15', gender:'female', email:'victoria.perez@school.com',    phone:'555-3004', address:'42 Daffodil Ave',    class_id:3, guardian:'Jose Perez',        g_phone:'555-3005' },
  { roll:'STU035', first:'Henry',     last:'Roberts',   dob:'2007-11-28', gender:'male',   email:'henry.roberts@school.com',     phone:'555-3006', address:'56 Elderberry Way',  class_id:3, guardian:'Carol Roberts',     g_phone:'555-3007' },
  { roll:'STU036', first:'Luna',      last:'Turner',    dob:'2007-06-11', gender:'female', email:'luna.turner@school.com',       phone:'555-3008', address:'70 Foxglove Dr',     class_id:3, guardian:'Arthur Turner',     g_phone:'555-3009' },
  { roll:'STU037', first:'Owen',      last:'Phillips',  dob:'2007-04-24', gender:'male',   email:'owen.phillips@school.com',     phone:'555-3010', address:'84 Gardenia Ct',     class_id:3, guardian:'Doris Phillips',    g_phone:'555-3011' },
  { roll:'STU038', first:'Penelope',  last:'Campbell',  dob:'2007-09-07', gender:'female', email:'penelope.campbell@school.com', phone:'555-3012', address:'98 Heather Lane',    class_id:3, guardian:'Raymond Campbell',  g_phone:'555-3013' },
  { roll:'STU039', first:'Jack',      last:'Parker',    dob:'2007-02-20', gender:'male',   email:'jack.parker@school.com',       phone:'555-3014', address:'112 Iris Blvd',      class_id:3, guardian:'Kathleen Parker',   g_phone:'555-3015' },
  { roll:'STU040', first:'Layla',     last:'Evans',     dob:'2007-12-03', gender:'female', email:'layla.evans@school.com',       phone:'555-3016', address:'126 Juniper Rd',     class_id:3, guardian:'Gregory Evans',     g_phone:'555-3017' },
  { roll:'STU041', first:'Wyatt',     last:'Edwards',   dob:'2007-07-16', gender:'male',   email:'wyatt.edwards@school.com',     phone:'555-3018', address:'140 Kiwi St',        class_id:3, guardian:'Diane Edwards',     g_phone:'555-3019' },
  { roll:'STU042', first:'Riley',     last:'Collins',   dob:'2007-05-29', gender:'female', email:'riley.collins@school.com',     phone:'555-3020', address:'154 Lavender Ave',   class_id:3, guardian:'Wayne Collins',     g_phone:'555-3021' },
  { roll:'STU043', first:'Gabriel',   last:'Stewart',   dob:'2007-10-12', gender:'male',   email:'gabriel.stewart@school.com',   phone:'555-3022', address:'168 Magnolia Way',   class_id:3, guardian:'Brenda Stewart',    g_phone:'555-3023' },

  // ── Grade 12 A (class_id=4) ─────────────────────────────────────────────
  { roll:'STU044', first:'Zoey',      last:'Sanchez',   dob:'2006-04-05', gender:'female', email:'zoey.sanchez@school.com',      phone:'555-4001', address:'15 Narcissus Rd',    class_id:4, guardian:'Luis Sanchez',      g_phone:'555-4000' },
  { roll:'STU045', first:'Carter',    last:'Morris',    dob:'2006-09-18', gender:'male',   email:'carter.morris@school.com',     phone:'555-4002', address:'30 Orchid Lane',     class_id:4, guardian:'Frances Morris',    g_phone:'555-4003' },
  { roll:'STU046', first:'Nora',      last:'Rogers',    dob:'2006-02-01', gender:'female', email:'nora.rogers@school.com',       phone:'555-4004', address:'45 Pansy Blvd',      class_id:4, guardian:'Eugene Rogers',     g_phone:'555-4005' },
  { roll:'STU047', first:'Jayden',    last:'Reed',      dob:'2006-11-14', gender:'male',   email:'jayden.reed@school.com',       phone:'555-4006', address:'60 Quince Dr',       class_id:4, guardian:'Judith Reed',       g_phone:'555-4007' },
  { roll:'STU048', first:'Lily',      last:'Cook',      dob:'2006-06-27', gender:'female', email:'lily.cook@school.com',         phone:'555-4008', address:'75 Rosemary Ct',     class_id:4, guardian:'Albert Cook',       g_phone:'555-4009' },
  { roll:'STU049', first:'Dylan',     last:'Morgan',    dob:'2006-03-10', gender:'male',   email:'dylan.morgan@school.com',      phone:'555-4010', address:'90 Sage Ave',        class_id:4, guardian:'Cheryl Morgan',     g_phone:'555-4011' },
  { roll:'STU050', first:'Hannah',    last:'Bell',      dob:'2006-12-23', gender:'female', email:'hannah.bell@school.com',       phone:'555-4012', address:'105 Thyme St',       class_id:4, guardian:'Ralph Bell',        g_phone:'555-4013' },
  { roll:'STU051', first:'Ryan',      last:'Murphy',    dob:'2006-08-06', gender:'male',   email:'ryan.murphy@school.com',       phone:'555-4014', address:'120 Umber Way',      class_id:4, guardian:'Evelyn Murphy',     g_phone:'555-4015' },
  { roll:'STU052', first:'Addison',   last:'Bailey',    dob:'2006-05-19', gender:'female', email:'addison.bailey@school.com',    phone:'555-4016', address:'135 Verbena Rd',     class_id:4, guardian:'Roy Bailey',        g_phone:'555-4017' },
  { roll:'STU053', first:'Nathan',    last:'Rivera',    dob:'2006-01-02', gender:'male',   email:'nathan.rivera@school.com',     phone:'555-4018', address:'150 Wisteria Lane',  class_id:4, guardian:'Gloria Rivera',     g_phone:'555-4019' },
  { roll:'STU054', first:'Leah',      last:'Cooper',    dob:'2006-10-15', gender:'female', email:'leah.cooper@school.com',       phone:'555-4020', address:'165 Xylosma Blvd',   class_id:4, guardian:'Howard Cooper',     g_phone:'555-4021' },
  { roll:'STU055', first:'Christian', last:'Richardson',dob:'2006-07-28', gender:'male',   email:'christian.richardson@school.com',phone:'555-4022',address:'180 Yarrow Ave',    class_id:4, guardian:'Lois Richardson',   g_phone:'555-4023' },
];

// ── Attendance data (random realistic patterns) ───────────────────────────────
const attendanceDates = [
  '2024-01-15','2024-01-16','2024-01-17','2024-01-18','2024-01-19',
  '2024-01-22','2024-01-23','2024-01-24','2024-01-25','2024-01-26',
  '2024-02-05','2024-02-06','2024-02-07','2024-02-08','2024-02-09',
  '2024-03-04','2024-03-05','2024-03-06','2024-03-07','2024-03-08',
];

// subject_id per class
const classSubjectMap = { 1: [1,2,3], 2: [2], 3: [4], 4: [5] };

// Exam ids per class
const classExamMap = { 1: [1,2,3], 2: [2], 3: [4], 4: [5] };

function randomStatus() {
  const r = Math.random();
  if (r < 0.78) return 'present';
  if (r < 0.90) return 'absent';
  if (r < 0.97) return 'late';
  return 'excused';
}

function randomMarks(max) {
  // Bell-curve-ish: mostly 50-95
  const base = 50 + Math.floor(Math.random() * 45);
  return Math.min(base, max);
}

function calcGrade(obtained, max) {
  const pct = (obtained / max) * 100;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

// ── Fee due dates ─────────────────────────────────────────────────────────────
const feeDueDates = ['2024-01-31','2024-02-29','2024-03-31'];
function randomFeeStatus() {
  const r = Math.random();
  if (r < 0.55) return 'paid';
  if (r < 0.70) return 'partial';
  if (r < 0.85) return 'pending';
  return 'overdue';
}
function randomPayMethod() {
  const m = ['cash','bank_transfer','online','cheque'];
  return m[Math.floor(Math.random() * m.length)];
}

// ── Insert ────────────────────────────────────────────────────────────────────
const insertStudent = db.prepare(`
  INSERT OR IGNORE INTO students
    (roll_number,first_name,last_name,date_of_birth,gender,email,phone,address,
     class_id,guardian_name,guardian_phone,admission_date)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,'2023-06-01')
`);

const insertAttendance = db.prepare(`
  INSERT OR IGNORE INTO attendance (student_id,subject_id,date,status,marked_by)
  VALUES (?,?,?,?,2)
`);

const insertMark = db.prepare(`
  INSERT OR IGNORE INTO marks (student_id,exam_id,marks_obtained,grade)
  VALUES (?,?,?,?)
`);

const insertFee = db.prepare(`
  INSERT OR IGNORE INTO fees
    (student_id,fee_type_id,amount,paid_amount,due_date,paid_date,status,payment_method)
  VALUES (?,1,5000,?,?,?,?,?)
`);

const getExam = db.prepare('SELECT id, max_marks FROM exams WHERE id = ?');

let inserted = 0;
let skipped  = 0;

const seedAll = db.transaction(() => {
  for (const s of students) {
    const result = insertStudent.run(
      s.roll, s.first, s.last, s.dob, s.gender,
      s.email, s.phone, s.address, s.class_id,
      s.guardian, s.g_phone
    );

    if (result.changes === 0) {
      skipped++;
      continue;
    }

    const studentId = result.lastInsertRowid;
    inserted++;

    // ── Attendance ──────────────────────────────────────────────────────────
    const subjects = classSubjectMap[s.class_id] || [1];
    for (const subjectId of subjects) {
      for (const date of attendanceDates) {
        insertAttendance.run(studentId, subjectId, date, randomStatus());
      }
    }

    // ── Marks ───────────────────────────────────────────────────────────────
    const examIds = classExamMap[s.class_id] || [];
    for (const examId of examIds) {
      const exam = getExam.get(examId);
      if (!exam) continue;
      const obtained = randomMarks(exam.max_marks);
      insertMark.run(studentId, examId, obtained, calcGrade(obtained, exam.max_marks));
    }

    // ── Fees (3 months of tuition) ──────────────────────────────────────────
    for (const dueDate of feeDueDates) {
      const status = randomFeeStatus();
      let paid = 0;
      let paidDate = null;
      let method = null;

      if (status === 'paid') {
        paid = 5000;
        paidDate = dueDate.replace(/-\d+$/, '-15');
        method = randomPayMethod();
      } else if (status === 'partial') {
        paid = [1000, 2000, 2500, 3000][Math.floor(Math.random() * 4)];
        method = randomPayMethod();
      }

      insertFee.run(studentId, paid, dueDate, paidDate, status, method);
    }
  }
});

seedAll();

console.log(`\n✅ Done!`);
console.log(`   Inserted : ${inserted} new students`);
console.log(`   Skipped  : ${skipped} (already exist)`);

// ── Summary ───────────────────────────────────────────────────────────────────
const total = db.prepare('SELECT COUNT(*) AS c FROM students WHERE is_active=1').get().c;
const byClass = db.prepare(`
  SELECT c.name || ' ' || c.section AS class_name, COUNT(s.id) AS count
  FROM students s JOIN classes c ON s.class_id = c.id
  WHERE s.is_active = 1
  GROUP BY c.id ORDER BY c.name, c.section
`).all();

console.log(`\n📊 Total active students: ${total}`);
console.log('   By class:');
byClass.forEach(r => console.log(`     ${r.class_name}: ${r.count} students`));

db.close();
