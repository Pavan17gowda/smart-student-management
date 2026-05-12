const express = require('express');
const { body } = require('express-validator');
const db       = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// ── GET /api/fees ────────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { student_id, status, from_date, to_date } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (student_id) { where += ' AND f.student_id = ?'; params.push(student_id); }
    if (status)     { where += ' AND f.status = ?';     params.push(status); }
    if (from_date)  { where += ' AND f.due_date >= ?';  params.push(from_date); }
    if (to_date)    { where += ' AND f.due_date <= ?';  params.push(to_date); }

    const [rows] = await db.query(
      `SELECT f.*,
              CONCAT(s.first_name,' ',s.last_name) AS student_name,
              s.roll_number,
              ft.name AS fee_type_name,
              (f.amount - f.paid_amount) AS balance
       FROM fees f
       JOIN students s  ON f.student_id = s.id
       JOIN fee_types ft ON f.fee_type_id = ft.id
       ${where}
       ORDER BY f.due_date DESC`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/fees/types ──────────────────────────────────────────────────────
router.get('/types', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM fee_types ORDER BY name');
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/fees ───────────────────────────────────────────────────────────
router.post(
  '/',
  authorize('admin'),
  [
    body('student_id').isInt(),
    body('fee_type_id').isInt(),
    body('amount').isFloat({ min: 0 }),
    body('due_date').isDate(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { student_id, fee_type_id, amount, due_date, remarks } = req.body;
      const [result] = await db.query(
        'INSERT INTO fees (student_id,fee_type_id,amount,due_date,remarks) VALUES (?,?,?,?,?)',
        [student_id, fee_type_id, amount, due_date, remarks || null]
      );
      res.status(201).json({ success: true, message: 'Fee record created', id: result.insertId });
    } catch (err) {
      next(err);
    }
  }
);

// ── PUT /api/fees/:id/pay ────────────────────────────────────────────────────
router.put('/:id/pay', authorize('admin'), async (req, res, next) => {
  try {
    const { paid_amount, payment_method, transaction_id } = req.body;
    const [[fee]] = await db.query('SELECT * FROM fees WHERE id = ?', [req.params.id]);
    if (!fee) return res.status(404).json({ success: false, message: 'Fee record not found' });

    const newPaid = parseFloat(fee.paid_amount) + parseFloat(paid_amount);
    let status = 'partial';
    if (newPaid >= fee.amount) status = 'paid';

    await db.query(
      `UPDATE fees SET paid_amount=?, status=?, paid_date=CURDATE(),
       payment_method=?, transaction_id=? WHERE id=?`,
      [newPaid, status, payment_method || 'cash', transaction_id || null, req.params.id]
    );
    res.json({ success: true, message: 'Payment recorded', status });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/fees/summary ────────────────────────────────────────────────────
router.get('/summary', authorize('admin'), async (req, res, next) => {
  try {
    const [[summary]] = await db.query(
      `SELECT
         SUM(amount)      AS total_fees,
         SUM(paid_amount) AS total_collected,
         SUM(amount - paid_amount) AS total_pending,
         SUM(status='paid')    AS paid_count,
         SUM(status='pending') AS pending_count,
         SUM(status='overdue') AS overdue_count
       FROM fees`
    );
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
