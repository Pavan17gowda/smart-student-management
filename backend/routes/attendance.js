const express = require('express');
const { body } = require('express-validator');
const db       = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// ── GET /api/attendance ──────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { student_id, subject_id, subject_name, date, from_date, to_date, class_id } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (student_id)   { where += ' AND a.student_id = ?';  params.push(student_id); }
    if (subject_id)   { where += ' AND a.subject_id = ?';  params.push(subject_id); }
    if (subject_name) { where += ' AND sub.name = ?';      params.push(subject_name); }
    if (date)         { where += ' AND a.date = ?';        params.push(date); }
    if (from_date)    { where += ' AND a.date >= ?';       params.push(from_date); }
    if (to_date)      { where += ' AND a.date <= ?';       params.push(to_date); }
    if (class_id)     { where += ' AND s.class_id = ?';    params.push(class_id); }

    const [rows] = await db.query(
      `SELECT a.*,
              (s.first_name || ' ' || s.last_name) AS student_name,
              s.roll_number,
              sub.name AS subject_name
       FROM attendance a
       JOIN students s ON a.student_id = s.id
       LEFT JOIN subjects sub ON a.subject_id = sub.id
       ${where}
       ORDER BY a.date DESC, s.roll_number`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/summary/:studentId ───────────────────────────────────
router.get('/summary/:studentId', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late,
         ROUND(CAST(SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) AS REAL)/COUNT(*)*100,2) AS attendance_pct
       FROM attendance
       WHERE student_id = ?`,
      [req.params.studentId]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/attendance ─────────────────────────────────────────────────────
router.post(
  '/',
  authorize('admin', 'teacher'),
  [
    body('records').isArray({ min: 1 }).withMessage('Records array required'),
    body('records.*.student_id').isInt(),
    body('records.*.date').isDate(),
    body('records.*.status').isIn(['present','absent','late','excused']),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { records, subject_id } = req.body;
      // Insert one by one for SQLite (no bulk VALUES ? with ON DUPLICATE)
      for (const r of records) {
        await db.query(
          `INSERT OR REPLACE INTO attendance (student_id,subject_id,date,status,remarks,marked_by)
           VALUES (?,?,?,?,?,?)`,
          [r.student_id, subject_id || null, r.date, r.status, r.remarks || null, req.user.id]
        );
      }
      res.status(201).json({ success: true, message: `${records.length} attendance records saved` });
    } catch (err) {
      next(err);
    }
  }
);

// ── PUT /api/attendance/:id ──────────────────────────────────────────────────
router.put('/:id', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const { status, remarks } = req.body;
    await db.query('UPDATE attendance SET status=?, remarks=? WHERE id=?', [status, remarks, req.params.id]);
    res.json({ success: true, message: 'Attendance updated' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
