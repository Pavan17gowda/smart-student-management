USE student_mgmt;

-- ─────────────────────────────────────────────
-- USERS  (passwords are bcrypt hashes of the plain-text shown)
-- Admin@123 / Teacher@123 / Student@123
-- ─────────────────────────────────────────────
INSERT INTO users (name, email, password, role) VALUES
('Super Admin',    'admin@school.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),
('John Teacher',   'teacher@school.com',  '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher'),
('Alice Student',  'student@school.com',  '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'),
('Mary Teacher',   'mary@school.com',     '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher'),
('Bob Student',    'bob@school.com',      '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student');

-- ─────────────────────────────────────────────
-- CLASSES
-- ─────────────────────────────────────────────
INSERT INTO classes (name, section, teacher_id) VALUES
('Grade 10', 'A', 2),
('Grade 10', 'B', 4),
('Grade 11', 'A', 2),
('Grade 12', 'A', 4);

-- ─────────────────────────────────────────────
-- STUDENTS
-- ─────────────────────────────────────────────
INSERT INTO students (user_id, roll_number, first_name, last_name, date_of_birth, gender, email, phone, address, class_id, guardian_name, guardian_phone, admission_date) VALUES
(3, 'STU001', 'Alice',   'Johnson', '2008-05-12', 'female', 'student@school.com', '555-0101', '123 Main St', 1, 'Robert Johnson', '555-0100', '2023-01-10'),
(5, 'STU002', 'Bob',     'Smith',   '2007-09-23', 'male',   'bob@school.com',     '555-0102', '456 Oak Ave',  1, 'Carol Smith',   '555-0103', '2023-01-10'),
(NULL,'STU003','Charlie','Brown',   '2008-03-15', 'male',   'charlie@school.com', '555-0104', '789 Pine Rd',  2, 'David Brown',   '555-0105', '2023-01-11'),
(NULL,'STU004','Diana',  'Prince',  '2007-11-30', 'female', 'diana@school.com',   '555-0106', '321 Elm St',   3, 'Zeus Prince',   '555-0107', '2023-01-12'),
(NULL,'STU005','Ethan',  'Hunt',    '2006-07-04', 'male',   'ethan@school.com',   '555-0108', '654 Maple Dr', 4, 'Jim Hunt',      '555-0109', '2022-01-15');

-- ─────────────────────────────────────────────
-- SUBJECTS
-- ─────────────────────────────────────────────
INSERT INTO subjects (name, code, class_id, teacher_id) VALUES
('Mathematics',  'MATH10', 1, 2),
('Science',      'SCI10',  1, 4),
('English',      'ENG10',  1, 2),
('Mathematics',  'MATH11', 3, 2),
('Physics',      'PHY12',  4, 4);

-- ─────────────────────────────────────────────
-- ATTENDANCE
-- ─────────────────────────────────────────────
INSERT INTO attendance (student_id, subject_id, date, status, marked_by) VALUES
(1, 1, '2024-01-15', 'present', 2),
(1, 1, '2024-01-16', 'present', 2),
(1, 1, '2024-01-17', 'absent',  2),
(2, 1, '2024-01-15', 'present', 2),
(2, 1, '2024-01-16', 'late',    2),
(2, 1, '2024-01-17', 'present', 2),
(3, 2, '2024-01-15', 'present', 4),
(3, 2, '2024-01-16', 'absent',  4),
(4, 4, '2024-01-15', 'present', 2),
(5, 5, '2024-01-15', 'present', 4);

-- ─────────────────────────────────────────────
-- EXAMS
-- ─────────────────────────────────────────────
INSERT INTO exams (name, exam_type, class_id, subject_id, exam_date, max_marks) VALUES
('Unit Test 1 - Math',    'unit_test', 1, 1, '2024-02-10', 50),
('Midterm - Science',     'midterm',   1, 2, '2024-03-15', 100),
('Final - English',       'final',     1, 3, '2024-05-20', 100),
('Unit Test 1 - Math 11', 'unit_test', 3, 4, '2024-02-12', 50),
('Final - Physics',       'final',     4, 5, '2024-05-22', 100);

-- ─────────────────────────────────────────────
-- MARKS
-- ─────────────────────────────────────────────
INSERT INTO marks (student_id, exam_id, marks_obtained, grade) VALUES
(1, 1, 45, 'A'),
(1, 2, 82, 'B'),
(1, 3, 91, 'A+'),
(2, 1, 38, 'B'),
(2, 2, 74, 'B'),
(2, 3, 68, 'C'),
(3, 2, 55, 'C'),
(4, 4, 47, 'A'),
(5, 5, 88, 'A');

-- ─────────────────────────────────────────────
-- FEE TYPES
-- ─────────────────────────────────────────────
INSERT INTO fee_types (name, amount, description) VALUES
('Tuition Fee',    5000.00, 'Monthly tuition fee'),
('Library Fee',     500.00, 'Annual library fee'),
('Sports Fee',      300.00, 'Annual sports fee'),
('Exam Fee',        200.00, 'Per exam fee'),
('Transport Fee',  1500.00, 'Monthly transport fee');

-- ─────────────────────────────────────────────
-- FEES
-- ─────────────────────────────────────────────
INSERT INTO fees (student_id, fee_type_id, amount, paid_amount, due_date, paid_date, status, payment_method) VALUES
(1, 1, 5000.00, 5000.00, '2024-01-31', '2024-01-20', 'paid',    'online'),
(1, 2,  500.00,  500.00, '2024-01-31', '2024-01-20', 'paid',    'cash'),
(2, 1, 5000.00, 2500.00, '2024-01-31', NULL,         'partial', 'bank_transfer'),
(2, 3,  300.00,    0.00, '2024-01-31', NULL,         'pending', NULL),
(3, 1, 5000.00,    0.00, '2024-01-31', NULL,         'overdue', NULL),
(4, 1, 5000.00, 5000.00, '2024-02-28', '2024-02-15', 'paid',    'online'),
(5, 1, 5000.00, 5000.00, '2024-02-28', '2024-02-10', 'paid',    'cash');
