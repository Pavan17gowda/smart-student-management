/**
 * Reseed marks with exact band distribution for BOTH exams.
 * Students are shuffled DIFFERENTLY for midterm vs final (independent random).
 *
 * MIDTERM (out of 600):
 *   6  students → > 570  (571–595)
 *  12  students → > 500  (501–569)
 *  34  students → > 400  (401–499)
 *   3  students → ≤ 400  (280–399)
 *  Total = 55 ✓
 *
 * FINAL (out of 600):
 *   Same band structure but different random students
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

// ── Helpers ───────────────────────────────────────────────────────────────────
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 0x100000000; };
}

function shuffleArr(arr, seed) {
  const a = [...arr], rand = seededRand(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function calcGrade(marks) {
  const pct = marks / 6; // out of 100 average
  if (pct >= 90) return 'A+'; if (pct >= 80) return 'A'; if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';  if (pct >= 50) return 'D'; return 'F';
}

function calcSubjectGrade(marks) {
  if (marks >= 90) return 'A+'; if (marks >= 80) return 'A'; if (marks >= 70) return 'B';
  if (marks >= 60) return 'C';  if (marks >= 50) return 'D'; return 'F';
}

// Distribute total marks across 6 subjects naturally (not equal split)
// Guarantees the sum equals exactly `total`
function distributeMarks(total, rand) {
  const SUBJECTS = 6;
  const avg = total / SUBJECTS;
  let marks = [];
  let remaining = total;

  for (let i = 0; i < SUBJECTS - 1; i++) {
    const left = SUBJECTS - i;
    // Each subject: avg ± variance, but keep remaining feasible
    const minM = Math.max(10, Math.ceil((remaining - (left - 1) * 100)));
    const maxM = Math.min(100, Math.floor(remaining - (left - 1) * 10));
    const range = Math.max(0, maxM - minM);
    const m = minM + Math.floor(rand() * (range + 1));
    marks.push(m);
    remaining -= m;
  }
  // Last subject = exact remainder, clamped
  marks.push(Math.max(10, Math.min(100, remaining)));

  // Shuffle so high/low isn't always the same subject
  return shuffleArr(marks, Math.floor(rand() * 99999));
}

// ── Band definitions ──────────────────────────────────────────────────────────
// Each band: { count, minTotal, maxTotal }
const BANDS = [
  { count:  6, minTotal: 571, maxTotal: 592 },  // > 570
  { count: 12, minTotal: 501, maxTotal: 569 },  // > 500
  { count: 34, minTotal: 401, maxTotal: 499 },  // > 400
  { count:  3, minTotal: 280, maxTotal: 399 },  // ≤ 400
];

// Build total-marks array (55 values)
function buildTotals(seed) {
  const totals = [];
  BANDS.forEach(band => {
    const rand  = seededRand(seed + band.minTotal);
    const range = band.maxTotal - band.minTotal;
    for (let i = 0; i < band.count; i++) {
      totals.push(band.minTotal + Math.floor(rand() * (range + 1)));
    }
  });
  return totals; // length = 55
}

// ── Load data ─────────────────────────────────────────────────────────────────
const allStudents = db.prepare(
  'SELECT id, roll_number FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

const SUBJECT_NAMES = ['Kannada', 'English', 'Hindi', 'Science', 'Mathematics', 'Social'];
const subjects = db.prepare(
  'SELECT id, name FROM subjects WHERE class_id=1 ORDER BY id'
).all();

// Map subject name → id
const subjIdMap = {};
subjects.forEach(s => { subjIdMap[s.name] = s.id; });

// Get exam ids: subject_id → { midterm: examId, final: examId }
const examMap = {};
subjects.forEach(s => {
  const mid = db.prepare("SELECT id FROM exams WHERE subject_id=? AND exam_type='midterm'").get(s.id);
  const fin = db.prepare("SELECT id FROM exams WHERE subject_id=? AND exam_type='final'").get(s.id);
  examMap[s.id] = { midterm: mid?.id, final: fin?.id };
});

console.log(`Students: ${allStudents.length}`);
console.log(`Subjects: ${subjects.length}`);

// ── Clear marks ───────────────────────────────────────────────────────────────
console.log('\n🗑  Clearing marks…');
db.prepare('DELETE FROM marks').run();

const insMark = db.prepare(
  'INSERT INTO marks (student_id, exam_id, marks_obtained, grade) VALUES (?,?,?,?)'
);

// ── MIDTERM ───────────────────────────────────────────────────────────────────
console.log('\n📝 Seeding MIDTERM marks…');
const midStudents = shuffleArr(allStudents, 20260512);  // seed A
const midTotals   = buildTotals(1001);

db.transaction(() => {
  midStudents.forEach((student, si) => {
    const total = midTotals[si];
    const rand  = seededRand(student.id * 1117 + 20260512);
    const subjectMarks = distributeMarks(total, rand);

    subjects.forEach((subj, i) => {
      const m      = subjectMarks[i];
      const examId = examMap[subj.id]?.midterm;
      if (examId) insMark.run(student.id, examId, m, calcSubjectGrade(m));
    });
  });
})();

// ── FINAL ─────────────────────────────────────────────────────────────────────
console.log('📝 Seeding FINAL marks…');
const finStudents = shuffleArr(allStudents, 20261205);  // seed B (different)
const finTotals   = buildTotals(2002);

db.transaction(() => {
  finStudents.forEach((student, si) => {
    const total = finTotals[si];
    const rand  = seededRand(student.id * 2239 + 20261205);
    const subjectMarks = distributeMarks(total, rand);

    subjects.forEach((subj, i) => {
      const m      = subjectMarks[i];
      const examId = examMap[subj.id]?.final;
      if (examId) insMark.run(student.id, examId, m, calcSubjectGrade(m));
    });
  });
})();

// ── Verify ────────────────────────────────────────────────────────────────────
console.log('\n📊 Verification:\n');

function verifyBands(examType, label) {
  const rows = db.prepare(`
    SELECT s.roll_number, s.id,
           SUM(m.marks_obtained) AS total
    FROM marks m
    JOIN exams e ON m.exam_id = e.id
    JOIN students s ON m.student_id = s.id
    WHERE e.exam_type = ? AND e.class_id = 1
    GROUP BY s.id
    ORDER BY total DESC
  `).all(examType);

  const b570  = rows.filter(r => r.total > 570);
  const b500  = rows.filter(r => r.total > 500 && r.total <= 570);
  const b400  = rows.filter(r => r.total > 400 && r.total <= 500);
  const bLow  = rows.filter(r => r.total <= 400);

  console.log(`── ${label} ──`);
  console.log(`  > 570 : ${b570.length}  → ${b570.map(r=>`${r.roll_number}(${r.total})`).join(', ')}`);
  console.log(`  > 500 : ${b500.length}  → ${b500.map(r=>`${r.roll_number}(${r.total})`).join(', ')}`);
  console.log(`  > 400 : ${b400.length}  → ${b400.slice(0,5).map(r=>`${r.roll_number}(${r.total})`).join(', ')}…`);
  console.log(`  ≤ 400 : ${bLow.length}  → ${bLow.map(r=>`${r.roll_number}(${r.total})`).join(', ')}`);
  console.log(`  Total : ${rows.length}\n`);
}

verifyBands('midterm', 'MIDTERM');
verifyBands('final',   'FINAL EXAM');

const totalMarks = db.prepare('SELECT COUNT(*) AS c FROM marks').get().c;
console.log(`Total mark records: ${totalMarks} (expected 660)`);

db.close();
