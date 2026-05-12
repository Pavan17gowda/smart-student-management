const express = require('express');
const db       = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { toCSV } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate, authorize('admin', 'teacher'));

// ── GET /api/reports/attendance ──────────────────────────────────────────────
router.get('/attendance', async (req, res, next) => {
  try {
    const { class_id, from_date, to_date, format } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (class_id)  { where += ' AND s.class_id = ?'; params.push(class_id); }
    if (from_date) { where += ' AND a.date >= ?';    params.push(from_date); }
    if (to_date)   { where += ' AND a.date <= ?';    params.push(to_date); }

    const [rows] = await db.query(
      `SELECT s.roll_number,
              (s.first_name || ' ' || s.last_name) AS student_name,
              c.name AS class_name, c.section,
              COUNT(*) AS total_days,
              SUM(CASE WHEN a.status='present' THEN 1 ELSE 0 END) AS present,
              SUM(CASE WHEN a.status='absent'  THEN 1 ELSE 0 END) AS absent,
              SUM(CASE WHEN a.status='late'    THEN 1 ELSE 0 END) AS late,
              ROUND(CAST(SUM(CASE WHEN a.status IN ('present','late') THEN 1 ELSE 0 END) AS REAL)/COUNT(*)*100,2) AS attendance_pct
       FROM attendance a
       JOIN students s ON a.student_id = s.id
       LEFT JOIN classes c ON s.class_id = c.id
       ${where}
       GROUP BY s.id
       ORDER BY s.roll_number`,
      params
    );

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance_report.csv"');
      return res.send(toCSV(rows));
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/reports/results ─────────────────────────────────────────────────
router.get('/results', async (req, res, next) => {
  try {
    const { class_id, exam_id, format } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (class_id) { where += ' AND e.class_id = ?'; params.push(class_id); }
    if (exam_id)  { where += ' AND m.exam_id = ?';  params.push(exam_id); }

    const [rows] = await db.query(
      `SELECT s.roll_number,
              (s.first_name || ' ' || s.last_name) AS student_name,
              e.name AS exam_name, e.max_marks,
              sub.name AS subject_name,
              m.marks_obtained, m.grade,
              ROUND(CAST(m.marks_obtained AS REAL)/e.max_marks*100,2) AS percentage
       FROM marks m
       JOIN students s ON m.student_id = s.id
       JOIN exams e    ON m.exam_id = e.id
       LEFT JOIN subjects sub ON e.subject_id = sub.id
       ${where}
       ORDER BY s.roll_number`,
      params
    );

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="results_report.csv"');
      return res.send(toCSV(rows));
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/reports/fees ────────────────────────────────────────────────────
router.get('/fees', async (req, res, next) => {
  try {
    const { status, format } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (status) { where += ' AND f.status = ?'; params.push(status); }

    const [rows] = await db.query(
      `SELECT s.roll_number,
              (s.first_name || ' ' || s.last_name) AS student_name,
              ft.name AS fee_type, f.amount, f.paid_amount,
              (f.amount - f.paid_amount) AS balance,
              f.status, f.due_date, f.paid_date
       FROM fees f
       JOIN students s   ON f.student_id = s.id
       JOIN fee_types ft ON f.fee_type_id = ft.id
       ${where}
       ORDER BY f.due_date, s.roll_number`,
      params
    );

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="fees_report.csv"');
      return res.send(toCSV(rows));
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
