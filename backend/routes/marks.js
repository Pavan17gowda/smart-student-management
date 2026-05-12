const express = require('express');
const { body } = require('express-validator');
const db       = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { calculateGrade } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

// ── GET /api/marks ───────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { student_id, exam_id, class_id } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (student_id) { where += ' AND m.student_id = ?'; params.push(student_id); }
    if (exam_id)    { where += ' AND m.exam_id = ?';    params.push(exam_id); }
    if (class_id)   { where += ' AND e.class_id = ?';   params.push(class_id); }

    const [rows] = await db.query(
      `SELECT m.*,
              CONCAT(s.first_name,' ',s.last_name) AS student_name,
              s.roll_number,
              e.name AS exam_name, e.max_marks, e.exam_type,
              sub.name AS subject_name,
              ROUND(m.marks_obtained/e.max_marks*100,2) AS percentage
       FROM marks m
       JOIN students s ON m.student_id = s.id
       JOIN exams e    ON m.exam_id = e.id
       LEFT JOIN subjects sub ON e.subject_id = sub.id
       ${where}
       ORDER BY s.roll_number, e.exam_date`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/marks ──────────────────────────────────────────────────────────
router.post(
  '/',
  authorize('admin', 'teacher'),
  [
    body('student_id').isInt(),
    body('exam_id').isInt(),
    body('marks_obtained').isFloat({ min: 0 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { student_id, exam_id, marks_obtained, remarks } = req.body;

      // Get max marks for grade calculation
      const [[exam]] = await db.query('SELECT max_marks FROM exams WHERE id = ?', [exam_id]);
      if (!exam) return res.status(404).json({ success: false, message: 'Exam not found' });

      const grade = calculateGrade(marks_obtained, exam.max_marks);

      const [result] = await db.query(
        `INSERT INTO marks (student_id,exam_id,marks_obtained,grade,remarks)
         VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE marks_obtained=VALUES(marks_obtained), grade=VALUES(grade), remarks=VALUES(remarks)`,
        [student_id, exam_id, marks_obtained, grade, remarks || null]
      );
      res.status(201).json({ success: true, message: 'Marks saved', grade });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /api/marks/bulk ─────────────────────────────────────────────────────
router.post('/bulk', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { exam_id, records } = req.body;
    const [[exam]] = await db.query('SELECT max_marks FROM exams WHERE id = ?', [exam_id]);
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found' });

    const values = records.map(r => [
      r.student_id, exam_id, r.marks_obtained,
      calculateGrade(r.marks_obtained, exam.max_marks),
      r.remarks || null,
    ]);

    await db.query(
      `INSERT INTO marks (student_id,exam_id,marks_obtained,grade,remarks) VALUES ?
       ON DUPLICATE KEY UPDATE marks_obtained=VALUES(marks_obtained), grade=VALUES(grade)`,
      [values]
    );
    res.status(201).json({ success: true, message: `${records.length} marks saved` });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/marks/exams ─────────────────────────────────────────────────────
router.get('/exams', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT e.*, sub.name AS subject_name, c.name AS class_name, c.section
       FROM exams e
       LEFT JOIN subjects sub ON e.subject_id = sub.id
       LEFT JOIN classes c ON e.class_id = c.id
       ORDER BY e.exam_date DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/marks/exams ────────────────────────────────────────────────────
router.post('/exams', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { name, exam_type, class_id, subject_id, exam_date, max_marks } = req.body;
    const [result] = await db.query(
      'INSERT INTO exams (name,exam_type,class_id,subject_id,exam_date,max_marks) VALUES (?,?,?,?,?,?)',
      [name, exam_type, class_id, subject_id, exam_date, max_marks || 100]
    );
    res.status(201).json({ success: true, message: 'Exam created', id: result.insertId });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
