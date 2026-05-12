const express = require('express');
const db       = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// ── GET /api/dashboard/stats ─────────────────────────────────────────────────
router.get('/stats', async (req, res, next) => {
  try {
    const [[students]]   = await db.query('SELECT COUNT(*) AS count FROM students WHERE is_active=1');
    const [[teachers]]   = await db.query("SELECT COUNT(*) AS count FROM users WHERE role='teacher' AND is_active=1");
    const [[classes]]    = await db.query('SELECT COUNT(*) AS count FROM classes');
    const [[feeSummary]] = await db.query(
      'SELECT SUM(paid_amount) AS collected, SUM(amount-paid_amount) AS pending FROM fees'
    );
    // Today's attendance — total records + breakdown by status
    const [[todayAtt]] = await db.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
              SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent,
              SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late
       FROM attendance WHERE date = date('now')`
    );

    res.json({
      success: true,
      data: {
        totalStudents:   students.count,
        totalTeachers:   teachers.count,
        totalClasses:    classes.count,
        feesCollected:   feeSummary.collected || 0,
        feesPending:     feeSummary.pending   || 0,
        todayAttendance: {
          total:   todayAtt.total   || 0,
          present: todayAtt.present || 0,
          absent:  todayAtt.absent  || 0,
          late:    todayAtt.late    || 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/dashboard/attendance-trend ──────────────────────────────────────
// Returns last 30 days of attendance grouped by date
router.get('/attendance-trend', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT date,
              COUNT(*) AS total,
              SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
              SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent,
              SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late
       FROM attendance
       WHERE date >= date('now','-30 days')
       GROUP BY date
       ORDER BY date`
    );

    // If no recent data, return last 30 days of whatever data exists
    if (rows.length === 0) {
      const [allRows] = await db.query(
        `SELECT date,
                COUNT(*) AS total,
                SUM(CASE WHEN status='present' THEN 1 ELSE 0 END) AS present,
                SUM(CASE WHEN status='absent'  THEN 1 ELSE 0 END) AS absent,
                SUM(CASE WHEN status='late'    THEN 1 ELSE 0 END) AS late
         FROM attendance
         GROUP BY date
         ORDER BY date DESC
         LIMIT 30`
      );
      return res.json({ success: true, data: allRows.reverse() });
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/dashboard/fee-collection ────────────────────────────────────────
router.get('/fee-collection', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT strftime('%Y-%m', paid_date) AS month,
              SUM(paid_amount) AS collected
       FROM fees
       WHERE paid_date IS NOT NULL AND paid_date != ''
       GROUP BY strftime('%Y-%m', paid_date)
       ORDER BY month
       LIMIT 12`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/dashboard/grade-distribution ────────────────────────────────────
router.get('/grade-distribution', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT grade, COUNT(*) AS count
       FROM marks
       WHERE grade IS NOT NULL AND grade != ''
       GROUP BY grade
       ORDER BY grade`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
