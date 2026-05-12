const express = require('express');
const db       = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT c.*, u.name AS teacher_name,
              COUNT(s.id) AS student_count
       FROM classes c
       LEFT JOIN users u ON c.teacher_id = u.id
       LEFT JOIN students s ON s.class_id = c.id AND s.is_active = 1
       GROUP BY c.id
       ORDER BY c.name, c.section`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authorize('admin'), async (req, res, next) => {
  try {
    const { name, section, teacher_id } = req.body;
    const [result] = await db.query(
      'INSERT INTO classes (name,section,teacher_id) VALUES (?,?,?)',
      [name, section, teacher_id || null]
    );
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const { name, section, teacher_id } = req.body;
    await db.query('UPDATE classes SET name=?,section=?,teacher_id=? WHERE id=?',
      [name, section, teacher_id || null, req.params.id]);
    res.json({ success: true, message: 'Class updated' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM classes WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Class deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
