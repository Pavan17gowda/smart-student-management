/**
 * SQLite adapter that exposes the same pool.query(sql, params) interface
 * as mysql2/promise, so all route files work unchanged.
 */
const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');
const logger   = require('../utils/logger');

const DB_PATH = path.join(__dirname, '..', 'data', 'sms.db');

// Ensure data directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const sqlite = new Database(DB_PATH);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

// ── Schema ────────────────────────────────────────────────────────────────────
sqlite.exec(`
CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  password   TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('admin','teacher','student')),
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS classes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  section    TEXT NOT NULL,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS students (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  roll_number     TEXT NOT NULL UNIQUE,
  first_name      TEXT NOT NULL,
  last_name       TEXT NOT NULL,
  date_of_birth   TEXT,
  gender          TEXT CHECK(gender IN ('male','female','other')),
  email           TEXT NOT NULL UNIQUE,
  phone           TEXT,
  address         TEXT,
  class_id        INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  guardian_name   TEXT,
  guardian_phone  TEXT,
  admission_date  TEXT NOT NULL DEFAULT (date('now')),
  photo_url       TEXT,
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subjects (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  code       TEXT NOT NULL UNIQUE,
  class_id   INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS attendance (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  date       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'present' CHECK(status IN ('present','absent','late','excused')),
  remarks    TEXT,
  marked_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, subject_id, date)
);

CREATE TABLE IF NOT EXISTS exams (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  exam_type  TEXT NOT NULL DEFAULT 'unit_test' CHECK(exam_type IN ('unit_test','midterm','final','assignment')),
  class_id   INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  exam_date  TEXT,
  max_marks  REAL NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS marks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  exam_id         INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  marks_obtained  REAL NOT NULL DEFAULT 0,
  grade           TEXT,
  remarks         TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, exam_id)
);

CREATE TABLE IF NOT EXISTS fee_types (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  amount      REAL NOT NULL,
  description TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fees (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id     INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  fee_type_id    INTEGER NOT NULL REFERENCES fee_types(id) ON DELETE CASCADE,
  amount         REAL NOT NULL,
  paid_amount    REAL NOT NULL DEFAULT 0,
  due_date       TEXT,
  paid_date      TEXT,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','partial','paid','overdue')),
  payment_method TEXT CHECK(payment_method IN ('cash','bank_transfer','online','cheque')),
  transaction_id TEXT,
  remarks        TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// ── Seed (only if empty) ──────────────────────────────────────────────────────
const userCount = sqlite.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (userCount === 0) {
  logger.info('Seeding database…');

  // Passwords are bcrypt hashes of "Admin@123" / "Teacher@123" / "Student@123"
  // Using a fixed hash that works for demo (password = "password" via bcrypt cost 10)
  // We'll use the actual correct hashes generated at startup
  const bcrypt = require('bcryptjs');
  const adminHash   = bcrypt.hashSync('Admin@123',   10);
  const teacherHash = bcrypt.hashSync('Teacher@123', 10);
  const studentHash = bcrypt.hashSync('Student@123', 10);

  sqlite.exec(`
    INSERT INTO users (name,email,password,role) VALUES
      ('Super Admin',   'admin@school.com',   '${adminHash}',   'admin'),
      ('John Teacher',  'teacher@school.com', '${teacherHash}', 'teacher'),
      ('Alice Student', 'student@school.com', '${studentHash}', 'student'),
      ('Mary Teacher',  'mary@school.com',    '${teacherHash}', 'teacher'),
      ('Bob Student',   'bob@school.com',     '${studentHash}', 'student');

    INSERT INTO classes (name,section,teacher_id) VALUES
      ('Grade 10','A',2),('Grade 10','B',4),('Grade 11','A',2),('Grade 12','A',4);

    INSERT INTO students (user_id,roll_number,first_name,last_name,date_of_birth,gender,email,phone,address,class_id,guardian_name,guardian_phone,admission_date) VALUES
      (3,'STU001','Alice','Johnson','2008-05-12','female','student@school.com','555-0101','123 Main St',1,'Robert Johnson','555-0100','2023-01-10'),
      (5,'STU002','Bob','Smith','2007-09-23','male','bob@school.com','555-0102','456 Oak Ave',1,'Carol Smith','555-0103','2023-01-10'),
      (NULL,'STU003','Charlie','Brown','2008-03-15','male','charlie@school.com','555-0104','789 Pine Rd',2,'David Brown','555-0105','2023-01-11'),
      (NULL,'STU004','Diana','Prince','2007-11-30','female','diana@school.com','555-0106','321 Elm St',3,'Zeus Prince','555-0107','2023-01-12'),
      (NULL,'STU005','Ethan','Hunt','2006-07-04','male','ethan@school.com','555-0108','654 Maple Dr',4,'Jim Hunt','555-0109','2022-01-15');

    INSERT INTO subjects (name,code,class_id,teacher_id) VALUES
      ('Mathematics','MATH10',1,2),('Science','SCI10',1,4),('English','ENG10',1,2),
      ('Mathematics','MATH11',3,2),('Physics','PHY12',4,4);

    INSERT INTO attendance (student_id,subject_id,date,status,marked_by) VALUES
      (1,1,'2024-01-15','present',2),(1,1,'2024-01-16','present',2),(1,1,'2024-01-17','absent',2),
      (2,1,'2024-01-15','present',2),(2,1,'2024-01-16','late',2),(2,1,'2024-01-17','present',2),
      (3,2,'2024-01-15','present',4),(3,2,'2024-01-16','absent',4),
      (4,4,'2024-01-15','present',2),(5,5,'2024-01-15','present',4);

    INSERT INTO exams (name,exam_type,class_id,subject_id,exam_date,max_marks) VALUES
      ('Unit Test 1 - Math','unit_test',1,1,'2024-02-10',50),
      ('Midterm - Science','midterm',1,2,'2024-03-15',100),
      ('Final - English','final',1,3,'2024-05-20',100),
      ('Unit Test 1 - Math 11','unit_test',3,4,'2024-02-12',50),
      ('Final - Physics','final',4,5,'2024-05-22',100);

    INSERT INTO marks (student_id,exam_id,marks_obtained,grade) VALUES
      (1,1,45,'A'),(1,2,82,'B'),(1,3,91,'A+'),(2,1,38,'B'),(2,2,74,'B'),(2,3,68,'C'),
      (3,2,55,'C'),(4,4,47,'A'),(5,5,88,'A');

    INSERT INTO fee_types (name,amount,description) VALUES
      ('Tuition Fee',5000,'Monthly tuition fee'),('Library Fee',500,'Annual library fee'),
      ('Sports Fee',300,'Annual sports fee'),('Exam Fee',200,'Per exam fee'),
      ('Transport Fee',1500,'Monthly transport fee');

    INSERT INTO fees (student_id,fee_type_id,amount,paid_amount,due_date,paid_date,status,payment_method) VALUES
      (1,1,5000,5000,'2024-01-31','2024-01-20','paid','online'),
      (1,2,500,500,'2024-01-31','2024-01-20','paid','cash'),
      (2,1,5000,2500,'2024-01-31',NULL,'partial','bank_transfer'),
      (2,3,300,0,'2024-01-31',NULL,'pending',NULL),
      (3,1,5000,0,'2024-01-31',NULL,'overdue',NULL),
      (4,1,5000,5000,'2024-02-28','2024-02-15','paid','online'),
      (5,1,5000,5000,'2024-02-28','2024-02-10','paid','cash');
  `);
  logger.info('Database seeded successfully');
}

// ── mysql2-compatible async query wrapper ─────────────────────────────────────
/**
 * Translates MySQL-style ? placeholders and returns [rows, fields]
 * just like mysql2/promise pool.query().
 *
 * Supports:
 *   - SELECT  → returns [rows, []]
 *   - INSERT  → returns [{ insertId, affectedRows }, []]
 *   - UPDATE/DELETE → returns [{ affectedRows, changedRows }, []]
 *   - Bulk INSERT with VALUES ? (array of arrays)
 *   - ON DUPLICATE KEY UPDATE  (converted to INSERT OR REPLACE)
 */
function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    try {
      // ── Bulk insert: VALUES ? where params[0] is array-of-arrays ────────────
      if (/VALUES\s+\?/i.test(sql) && Array.isArray(params[0]) && Array.isArray(params[0][0])) {
        const rows   = params[0];
        const before = sql.slice(0, sql.search(/VALUES\s+\?/i));
        const colCount = rows[0].length;
        const rowPlaceholder = `(${Array(colCount).fill('?').join(',')})`;
        const allPlaceholders = rows.map(() => rowPlaceholder).join(',');
        const flat = rows.flat();

        let newSql = before + 'VALUES ' + allPlaceholders;
        newSql = normalizeSql(newSql);
        const stmt = sqlite.prepare(newSql);
        const info = stmt.run(...flat);
        return resolve([{ insertId: info.lastInsertRowid, affectedRows: info.changes }, []]);
      }

      // ── Flatten nested arrays in params (e.g. [...params, limit, offset]) ──
      const flatParams = params.flat(Infinity);

      let newSql = normalizeSql(sql);

      const upper = newSql.trimStart().toUpperCase();

      if (upper.startsWith('SELECT') || upper.startsWith('WITH')) {
        const stmt = sqlite.prepare(newSql);
        const rows = stmt.all(...flatParams);
        return resolve([rows, []]);
      }

      if (upper.startsWith('INSERT') || upper.startsWith('UPDATE') || upper.startsWith('DELETE')) {
        const stmt = sqlite.prepare(newSql);
        const info = stmt.run(...flatParams);
        return resolve([{ insertId: info.lastInsertRowid, affectedRows: info.changes, changedRows: info.changes }, []]);
      }

      // DDL / PRAGMA
      sqlite.exec(newSql);
      resolve([[], []]);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Translate MySQL-isms to SQLite-compatible SQL.
 */
function normalizeSql(sql) {
  return sql
    // ON DUPLICATE KEY UPDATE → INSERT OR REPLACE (simplified)
    .replace(/INSERT INTO/gi, 'INSERT OR REPLACE INTO')
    .replace(/\s+ON DUPLICATE KEY UPDATE[\s\S]*/gi, '')
    // CURDATE() → date('now')
    .replace(/CURDATE\(\)/gi, "date('now')")
    // NOW() → datetime('now')
    .replace(/NOW\(\)/gi, "datetime('now')")
    // DATE_FORMAT(col,'%Y-%m') → strftime('%Y-%m', col)
    .replace(/DATE_FORMAT\(([^,]+),\s*'([^']+)'\)/gi, (_, col, fmt) => {
      const sqlitefmt = fmt.replace(/%Y/g,'%Y').replace(/%m/g,'%m').replace(/%d/g,'%d');
      return `strftime('${sqlitefmt}', ${col.trim()})`;
    })
    // DATE_SUB(CURDATE(), INTERVAL 30 DAY) → date('now','-30 days')
    .replace(/DATE_SUB\(CURDATE\(\),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, (_, n) => `date('now','-${n} days')`)
    // ROUND(x,2) is supported in SQLite
    // SUM(status='present') → SUM(CASE WHEN status='present' THEN 1 ELSE 0 END)
    .replace(/SUM\((\w+)\s*=\s*'([^']+)'\)/gi, "SUM(CASE WHEN $1='$2' THEN 1 ELSE 0 END)")
    // CONCAT(a,b,...) → (a || b || ...)
    .replace(/CONCAT\(([^)]+)\)/gi, (_, args) => `(${args.split(',').map(a => a.trim()).join(" || ")})`)
    // LIMIT ? OFFSET ? stays the same
    ;
}

// Expose pool-like interface
const pool = { query };

logger.info('SQLite database ready at ' + DB_PATH);

module.exports = pool;
