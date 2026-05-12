import React, { useEffect, useState, useMemo } from 'react';
import { PlusIcon } from '@heroicons/react/24/outline';
import Modal  from '../components/Modal';
import api    from '../services/api';
import toast  from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import StudentMarksModal from '../components/StudentMarksModal';

const GRADE_COLOR = {
  'A+': 'badge-success', A: 'badge-success', B: 'badge-info',
  C: 'badge-warning',    D: 'badge-warning',  F: 'badge-danger',
};

const SUBJECTS = ['Kannada', 'English', 'Hindi', 'Science', 'Mathematics', 'Social'];

function calcGrade(pct) {
  if (pct >= 90) return 'A+'; if (pct >= 80) return 'A'; if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';  if (pct >= 50) return 'D'; return 'F';
}

function uniqueSubjectNames(subjects) {
  const seen = new Set();
  return subjects.filter(s => { if (seen.has(s.name)) return false; seen.add(s.name); return true; });
}

export default function Marks() {
  const { user }  = useAuth();
  const canEdit   = ['admin', 'teacher'].includes(user?.role);

  const [allMarks,  setAllMarks]  = useState([]);
  const [exams,     setExams]     = useState([]);
  const [students,  setStudents]  = useState([]);
  const [subjects,  setSubjects]  = useState([]);
  const [classes,   setClasses]   = useState([]);
  const [loading,   setLoading]   = useState(true);

  const [filterSubject,  setFilterSubject]  = useState('');   // '' = All Subjects
  const [filterExamType, setFilterExamType] = useState('');   // '' = All Exams

  const [showExamModal, setShowExamModal] = useState(false);
  const [showMarkModal, setShowMarkModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  const [examForm, setExamForm] = useState({
    name: '', exam_type: 'midterm', class_id: '', subject_id: '', exam_date: '', max_marks: 100,
  });
  const [markForm, setMarkForm] = useState({ student_id: '', exam_id: '', marks_obtained: '' });

  // Load everything once
  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/marks'),
      api.get('/marks/exams'),
      api.get('/classes'),
      api.get('/subjects'),
      api.get('/students', { params: { limit: 200 } }),
    ]).then(([m, e, c, s, st]) => {
      setAllMarks(m.data.data);
      setExams(e.data.data);
      setClasses(c.data.data);
      setSubjects(s.data.data);
      setStudents(st.data.data);
    }).finally(() => setLoading(false));
  }, []);

  // ── VIEW MODE ────────────────────────────────────────────────────────────────
  // "All Subjects" selected → aggregate view: one row per student per exam type
  // Specific subject selected → per-subject rows
  const isAggregateView = filterSubject === '';

  const displayRows = useMemo(() => {
    if (!isAggregateView) {
      // Filter by subject name and optionally exam type
      return allMarks.filter(m => {
        const matchSubj = m.subject_name === filterSubject;
        const matchType = !filterExamType || (
          filterExamType === 'midterm'
            ? m.exam_name?.toLowerCase().includes('mid')
            : m.exam_name?.toLowerCase().includes('final')
        );
        return matchSubj && matchType;
      });
    }

    // Aggregate: group by student + exam type → total /600
    const studentMap = {};
    allMarks.forEach(m => {
      const examType = m.exam_name?.toLowerCase().includes('mid') ? 'midterm' : 'final';
      if (filterExamType && filterExamType !== examType) return;

      const key = `${m.student_id}__${examType}`;
      if (!studentMap[key]) {
        studentMap[key] = {
          student_id:   m.student_id,
          roll_number:  m.roll_number,
          student_name: m.student_name,
          exam_type:    examType,
          exam_label:   examType === 'midterm' ? 'Midterm Exam' : 'Final Exam',
          total_marks:  0,
          max_marks:    600,
          subject_count: 0,
        };
      }
      studentMap[key].total_marks  += Number(m.marks_obtained);
      studentMap[key].subject_count += 1;
    });

    return Object.values(studentMap).sort((a, b) => {
      if (a.roll_number < b.roll_number) return -1;
      if (a.roll_number > b.roll_number) return 1;
      // midterm before final
      return a.exam_type === 'midterm' ? -1 : 1;
    });
  }, [allMarks, filterSubject, filterExamType, isAggregateView]);

  const subjectOptions = uniqueSubjectNames(subjects);
  const examTypeOptions = [
    { value: 'midterm', label: 'Midterm Exam' },
    { value: 'final',   label: 'Final Exam' },
  ];

  const createExam = async () => {
    try {
      await api.post('/marks/exams', examForm);
      toast.success('Exam created');
      const r = await api.get('/marks/exams');
      setExams(r.data.data);
      setShowExamModal(false);
    } catch {}
  };

  const saveMark = async () => {
    try {
      const res = await api.post('/marks', markForm);
      toast.success(`Marks saved – Grade: ${res.data.grade}`);
      const r = await api.get('/marks');
      setAllMarks(r.data.data);
      setShowMarkModal(false);
    } catch {}
  };

  // ── COLUMNS ──────────────────────────────────────────────────────────────────
  const aggregateCols = [
    { key: 'roll_number',  label: 'Roll No',   width: 'w-24' },
    {
      key: 'student_name', label: 'Student',   width: 'w-48',
      render: (v, row) => (
        <button
          onClick={() => setSelectedStudent(row)}
          className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left"
        >
          {v}
        </button>
      ),
    },
    {
      key: 'exam_label',   label: 'Exam',      width: 'w-36',
      render: v => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          v.includes('Mid') ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
        }`}>{v}</span>
      ),
    },
    {
      key: 'total_marks',  label: 'Total Marks', width: 'w-36',
      render: (v, row) => (
        <span className="font-bold text-gray-800">
          {v} <span className="text-gray-400 font-normal">/ {row.max_marks}</span>
        </span>
      ),
    },
    {
      key: 'pct', label: '%', width: 'w-20',
      render: (_, row) => {
        const pct = Math.round((row.total_marks / row.max_marks) * 100);
        return <span className="font-medium">{pct}%</span>;
      },
    },
    {
      key: 'grade', label: 'Grade', width: 'w-20',
      render: (_, row) => {
        const pct   = Math.round((row.total_marks / row.max_marks) * 100);
        const grade = calcGrade(pct);
        return <span className={`${GRADE_COLOR[grade] || 'badge-gray'} inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium`}>{grade}</span>;
      },
    },
    {
      key: 'subject_count', label: 'Subjects', width: 'w-24',
      render: v => <span className="text-gray-500 text-xs">{v}/6</span>,
    },
  ];

  const subjectCols = [
    { key: 'roll_number',    label: 'Roll No' },
    {
      key: 'student_name',   label: 'Student',
      render: (v, row) => (
        <button
          onClick={() => setSelectedStudent(row)}
          className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left"
        >
          {v}
        </button>
      ),
    },
    { key: 'subject_name',   label: 'Subject' },
    {
      key: 'exam_name',      label: 'Exam',
      render: v => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          v?.includes('Mid') ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
        }`}>{v}</span>
      ),
    },
    { key: 'marks_obtained', label: 'Marks', render: (v, r) => `${v} / ${r.max_marks}` },
    { key: 'percentage',     label: '%',     render: v => `${v}%` },
    {
      key: 'grade', label: 'Grade',
      render: v => <span className={`${GRADE_COLOR[v] || 'badge-gray'} inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium`}>{v}</span>,
    },
  ];

  const columns = isAggregateView ? aggregateCols : subjectCols;

  return (
    <div className="space-y-4">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Marks & Results</h2>
          <p className="text-gray-500 text-sm">
            {isAggregateView
              ? 'Showing total marks out of 600 · Click a student to see subject-wise breakdown'
              : `Showing ${filterSubject} marks · Click a student for full details`}
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button onClick={() => setShowExamModal(true)} className="btn-secondary flex items-center gap-2 text-sm">
              <PlusIcon className="w-4 h-4" /> Add Exam
            </button>
            <button onClick={() => setShowMarkModal(true)} className="btn-primary flex items-center gap-2 text-sm">
              <PlusIcon className="w-4 h-4" /> Add Marks
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Subject</label>
          <select
            className="input-field w-44"
            value={filterSubject}
            onChange={e => setFilterSubject(e.target.value)}
          >
            <option value="">All Subjects</option>
            {subjectOptions.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Exam Type</label>
          <select
            className="input-field w-44"
            value={filterExamType}
            onChange={e => setFilterExamType(e.target.value)}
          >
            <option value="">All Exams</option>
            {examTypeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="text-sm text-gray-400 self-end pb-2">
          {loading ? '…' : `${displayRows.length} records`}
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : displayRows.length === 0 ? (
          <p className="text-center text-gray-400 py-12 text-sm">No records found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {columns.map(col => (
                    <th key={col.key} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {displayRows.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50 transition-colors">
                    {columns.map(col => (
                      <td key={col.key} className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                        {col.render ? col.render(row[col.key], row) : row[col.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Exam Modal */}
      <Modal isOpen={showExamModal} onClose={() => setShowExamModal(false)} title="Create Exam">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Exam Name</label>
            <input type="text" className="input-field" value={examForm.name}
              onChange={e => setExamForm(p => ({ ...p, name: e.target.value }))} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Exam Type</label>
            <select className="input-field" value={examForm.exam_type}
              onChange={e => setExamForm(p => ({ ...p, exam_type: e.target.value }))}>
              <option value="midterm">Midterm Exam</option>
              <option value="final">Final Exam</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <select className="input-field" value={examForm.subject_id}
              onChange={e => setExamForm(p => ({ ...p, subject_id: e.target.value }))}>
              <option value="">Select subject</option>
              {uniqueSubjectNames(subjects).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
            <select className="input-field" value={examForm.class_id}
              onChange={e => setExamForm(p => ({ ...p, class_id: e.target.value }))}>
              <option value="">Select class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` ${c.section}` : ''}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Exam Date</label>
            <input type="date" className="input-field" value={examForm.exam_date}
              onChange={e => setExamForm(p => ({ ...p, exam_date: e.target.value }))} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Max Marks</label>
            <input type="number" className="input-field" value={examForm.max_marks}
              onChange={e => setExamForm(p => ({ ...p, max_marks: e.target.value }))} />
          </div>
          <button onClick={createExam} className="btn-primary w-full">Create Exam</button>
        </div>
      </Modal>

      {/* Add Marks Modal */}
      <Modal isOpen={showMarkModal} onClose={() => setShowMarkModal(false)} title="Add Marks">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Student</label>
            <select className="input-field" value={markForm.student_id}
              onChange={e => setMarkForm(p => ({ ...p, student_id: e.target.value }))}>
              <option value="">Select student</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.roll_number})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject – Exam</label>
            <select className="input-field" value={markForm.exam_id}
              onChange={e => setMarkForm(p => ({ ...p, exam_id: e.target.value }))}>
              <option value="">Select exam</option>
              {(() => {
                const seen = new Set();
                return exams.filter(e => {
                  const key = `${e.subject_name}__${e.exam_type}`;
                  if (seen.has(key)) return false;
                  seen.add(key);
                  return true;
                }).map(e => (
                  <option key={e.id} value={e.id}>{e.subject_name} – {e.name}</option>
                ));
              })()}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Marks Obtained</label>
            <input type="number" className="input-field" value={markForm.marks_obtained}
              onChange={e => setMarkForm(p => ({ ...p, marks_obtained: e.target.value }))} />
          </div>
          <button onClick={saveMark} className="btn-primary w-full">Save Marks</button>
        </div>
      </Modal>

      {/* Student marks detail modal */}
      <StudentMarksModal
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
      />
    </div>
  );
}
