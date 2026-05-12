const express  = require('express');
const { body, query, param } = require('express-validator');
const db        = require('../config/db');
const validate  = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { paginate } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

// ── GET /api/students ────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const page    = parseInt(req.query.page  || 1);
    const limit   = parseInt(req.query.limit || 10);
    const search  = req.query.search || '';
    const classId = req.query.class_id || '';
    const offset  = (page - 1) * limit;

    let where = 'WHERE s.is_active = 1';
    const params = [];

    if (search) {
      where += ' AND (s.first_name LIKE ? OR s.last_name LIKE ? OR s.roll_number LIKE ? OR s.email LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (classId) {
      where += ' AND s.class_id = ?';
      params.push(classId);
    }

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM students s ${where}`, params
    );

    const [rows] = await db.query(
      `SELECT s.*, (s.first_name || ' ' || s.last_name) AS full_name,
              c.name AS class_name, c.section
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.id
       ${where}
       ORDER BY s.roll_number ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({ success: true, ...paginate(rows, total, page, limit) });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/students/:id ────────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT s.*, (s.first_name || ' ' || s.last_name) AS full_name,
              c.name AS class_name, c.section
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.id
       WHERE s.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Student not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/students ───────────────────────────────────────────────────────
router.post(
  '/',
  authorize('admin', 'teacher'),
  [
    body('roll_number').notEmpty().withMessage('Roll number required'),
    body('first_name').notEmpty().withMessage('First name required'),
    body('last_name').notEmpty().withMessage('Last name required'),
    body('email').isEmail().withMessage('Valid email required'),
    body('class_id').isInt().withMessage('Class ID must be integer'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const {
        roll_number, first_name, last_name, date_of_birth, gender,
        email, phone, address, class_id, guardian_name, guardian_phone, admission_date,
      } = req.body;

      const [result] = await db.query(
        `INSERT INTO students
         (roll_number,first_name,last_name,date_of_birth,gender,email,phone,address,
          class_id,guardian_name,guardian_phone,admission_date)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [roll_number, first_name, last_name, date_of_birth || null, gender || null,
         email, phone || null, address || null, class_id,
         guardian_name || null, guardian_phone || null, admission_date || new Date()]
      );

      res.status(201).json({ success: true, message: 'Student created', id: result.insertId });
    } catch (err) {
      next(err);
    }
  }
);

// ── PUT /api/students/:id ────────────────────────────────────────────────────
router.put(
  '/:id',
  authorize('admin', 'teacher'),
  [
    body('first_name').optional().notEmpty(),
    body('last_name').optional().notEmpty(),
    body('email').optional().isEmail(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const allowed = [
        'first_name','last_name','date_of_birth','gender','email','phone',
        'address','class_id','guardian_name','guardian_phone','is_active',
      ];
      const fields = [];
      const values = [];
      for (const key of allowed) {
        if (req.body[key] !== undefined) {
          fields.push(`${key} = ?`);
          values.push(req.body[key]);
        }
      }
      if (fields.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });

      values.push(req.params.id);
      await db.query(`UPDATE students SET ${fields.join(', ')} WHERE id = ?`, values);
      res.json({ success: true, message: 'Student updated' });
    } catch (err) {
      next(err);
    }
  }
);

// ── DELETE /api/students/:id ─────────────────────────────────────────────────
router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    await db.query('UPDATE students SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Student deactivated' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
