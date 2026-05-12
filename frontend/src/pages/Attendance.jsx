import React, { useEffect, useState, useCallback } from 'react';
import api   from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import Table from '../components/Table';
import StudentAttendanceModal from '../components/StudentAttendanceModal';

const STATUS_OPTIONS = ['present', 'absent', 'late', 'excused'];
const STATUS_BADGE = {
  present: 'badge-success',
  absent:  'badge-danger',
  late:    'badge-warning',
  excused: 'badge-gray',
};

// Deduplicate subjects by name
function uniqueSubjects(subjects) {
  const seen = new Set();
  return subjects.filter(s => {
    if (seen.has(s.name)) return false;
    seen.add(s.name);
    return true;
  });
}

export default function Attendance() {
  const { user } = useAuth();
  const canEdit  = ['admin', 'teacher'].includes(user?.role);

  const [allSubjects,  setAllSubjects]  = useState([]);
  const [students,     setStudents]     = useState([]);
  const [records,      setRecords]      = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [saving,       setSaving]       = useState(false);

  const [subjectName,  setSubjectName]  = useState('');
  const [date,         setDate]         = useState(new Date().toISOString().slice(0, 10));
  const [markMode,     setMarkMode]     = useState(false);
  const [draft,        setDraft]        = useState({});

  // Modal state
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Load all subjects on mount
  useEffect(() => {
    api.get('/subjects').then(r => setAllSubjects(r.data.data));
  }, []);

  // When subject changes, load ALL students
  useEffect(() => {
    if (!subjectName) { setStudents([]); return; }
    api.get('/students', { params: { limit: 200 } })
      .then(r => setStudents(r.data.data));
  }, [subjectName]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (subjectName) params.subject_name = subjectName;
      if (date)        params.date         = date;
      const res = await api.get('/attendance', { params });
      setRecords(res.data.data);
    } finally {
      setLoading(false);
    }
  }, [subjectName, date]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const startMarking = () => {
    const initial = {};
    students.forEach(s => {
      const existing = records.find(r => r.student_id === s.id);
      initial[s.id] = existing?.status || 'present';
    });
    setDraft(initial);
    setMarkMode(true);
  };

  const saveAttendance = async () => {
    setSaving(true);
    try {
      const recs = students.map(s => {
        const subj = allSubjects.find(
          sub => sub.name === subjectName && sub.class_id === s.class_id
        );
        return { student_id: s.id, date, status: draft[s.id] || 'present', subject_id: subj?.id };
      });
      const bySubject = {};
      recs.forEach(r => {
        const key = r.subject_id || 'null';
        if (!bySubject[key]) bySubject[key] = [];
        bySubject[key].push({ student_id: r.student_id, date: r.date, status: r.status });
      });
      for (const [subjId, recList] of Object.entries(bySubject)) {
        await api.post('/attendance', {
          records: recList,
          subject_id: subjId !== 'null' ? parseInt(subjId) : null,
        });
      }
      toast.success('Attendance saved');
      setMarkMode(false);
      fetchRecords();
    } finally {
      setSaving(false);
    }
  };

  const subjectOptions = uniqueSubjects(allSubjects);

  // Build a lookup of student details from records for the modal
  const studentLookup = {};
  records.forEach(r => {
    if (!studentLookup[r.student_id]) {
      studentLookup[r.student_id] = {
        id:         r.student_id,
        roll_number: r.roll_number,
        full_name:  r.student_name,
        class_name: r.class_name,
        section:    r.section,
        class_id:   r.class_id,
      };
    }
  });

  const columns = [
    { key: 'roll_number',  label: 'Roll No' },
    {
      key: 'student_name',
      label: 'Student',
      render: (v, row) => (
        <button
          onClick={() => setSelectedStudent({
            id:          row.student_id,
            roll_number: row.roll_number,
            full_name:   row.student_name,
            class_name:  row.class_name,
            section:     row.section,
            class_id:    row.class_id,
          })}
          className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left"
        >
          {v}
        </button>
      ),
    },
    { key: 'subject_name', label: 'Subject' },
    { key: 'date',         label: 'Date' },
    {
      key: 'status', label: 'Status',
      render: v => <span className={STATUS_BADGE[v]}>{v}</span>,
    },
  ];

  return (
    <div className="space-y-4">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Attendance</h2>
          <p className="text-gray-500 text-sm">
            Track daily attendance · <span className="text-blue-500">Click a student name</span> to view their 30-day history
          </p>
        </div>
        {canEdit && subjectName && !markMode && (
          <button onClick={startMarking} className="btn-primary self-start">
            Mark Attendance
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Subject</label>
          <select
            className="input-field w-48"
            value={subjectName}
            onChange={e => { setSubjectName(e.target.value); setMarkMode(false); }}
          >
            <option value="">All Subjects</option>
            {subjectOptions.map(s => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Date</label>
          <input
            type="date"
            className="input-field"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>
      </div>

      {/* Mark attendance form */}
      {markMode && (
        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">
            Mark Attendance – {subjectName} – {date}
          </h3>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {students.map(s => (
              <div
                key={s.id}
                className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800">{s.full_name}</p>
                  <p className="text-xs text-gray-400">{s.roll_number}</p>
                </div>
                <div className="flex gap-2">
                  {STATUS_OPTIONS.map(st => (
                    <button
                      key={st}
                      onClick={() => setDraft(d => ({ ...d, [s.id]: st }))}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                        draft[s.id] === st
                          ? st === 'present' ? 'bg-green-500 text-white border-green-500'
                          : st === 'absent'  ? 'bg-red-500 text-white border-red-500'
                          : st === 'late'    ? 'bg-yellow-500 text-white border-yellow-500'
                          : 'bg-gray-500 text-white border-gray-500'
                          : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-3 mt-4">
            <button onClick={saveAttendance} disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save Attendance'}
            </button>
            <button onClick={() => setMarkMode(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Records table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">Attendance Records</h3>
          <span className="text-xs text-gray-400">{records.length} records</span>
        </div>
        <Table columns={columns} data={records} loading={loading} />
      </div>

      {/* Student detail modal */}
      <StudentAttendanceModal
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
      />
    </div>
  );
}
