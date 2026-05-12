const express = require('express');
const db       = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { class_id } = req.query;
    let where = '';
    const params = [];
    if (class_id) { where = 'WHERE sub.class_id = ?'; params.push(class_id); }

    const [rows] = await db.query(
      `SELECT sub.*, c.name AS class_name, c.section, u.name AS teacher_name
       FROM subjects sub
       LEFT JOIN classes c ON sub.class_id = c.id
       LEFT JOIN users u   ON sub.teacher_id = u.id
       ${where}
       ORDER BY sub.name`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const { name, code, class_id, teacher_id } = req.body;
    const [result] = await db.query(
      'INSERT INTO subjects (name,code,class_id,teacher_id) VALUES (?,?,?,?)',
      [name, code, class_id || null, teacher_id || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM subjects WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Subject deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
