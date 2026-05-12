const express = require('express');
const bcrypt  = require('bcryptjs');
const { body } = require('express-validator');
const db       = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('admin'));

// ── GET /api/users ───────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, role, is_active, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/users ──────────────────────────────────────────────────────────
router.post(
  '/',
  [
    body('name').notEmpty(),
    body('email').isEmail(),
    body('password').isLength({ min: 6 }),
    body('role').isIn(['admin','teacher','student']),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password, role } = req.body;
      const hashed = await bcrypt.hash(password, 10);
      const [result] = await db.query(
        'INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)',
        [name, email, hashed, role]
      );
      res.status(201).json({ success: true, message: 'User created', id: result.insertId });
    } catch (err) {
      next(err);
    }
  }
);

// ── PUT /api/users/:id ───────────────────────────────────────────────────────
router.put('/:id', async (req, res, next) => {
  try {
    const { name, email, role, is_active } = req.body;
    await db.query(
      'UPDATE users SET name=?, email=?, role=?, is_active=? WHERE id=?',
      [name, email, role, is_active, req.params.id]
    );
    res.json({ success: true, message: 'User updated' });
  } catch (err) {
    next(err);
  }
});

// ── DELETE /api/users/:id ────────────────────────────────────────────────────
router.delete('/:id', async (req, res, next) => {
  try {
    if (parseInt(req.params.id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete yourself' });
    }
    await db.query('UPDATE users SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'User deactivated' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
