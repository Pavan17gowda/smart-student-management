import React, { useEffect, useState } from 'react';
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import Table from '../components/Table';
import api   from '../services/api';

const TABS = ['attendance', 'results', 'fees'];

// Deduplicate subjects by name
function uniqueSubjectNames(subjects) {
  const seen = new Set();
  return subjects.filter(s => {
    if (seen.has(s.name)) return false;
    seen.add(s.name);
    return true;
  });
}

export default function Reports() {
  const [tab,       setTab]      = useState('attendance');
  const [data,      setData]     = useState([]);
  const [loading,   setLoading]  = useState(false);
  const [subjects,  setSubjects] = useState([]);
  const [subjectName, setSubjectName] = useState('');
  const [fromDate,  setFromDate] = useState('');
  const [toDate,    setToDate]   = useState('');
  const [status,    setStatus]   = useState('');

  useEffect(() => {
    api.get('/subjects').then(r => setSubjects(r.data.data));
  }, []);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = {};
      if (fromDate) params.from_date = fromDate;
      if (toDate)   params.to_date   = toDate;
      if (status)   params.status    = status;
      const res = await api.get(`/reports/${tab}`, { params });
      let result = res.data.data;

      // Client-side filter by subject name for results tab
      if (subjectName && tab === 'results') {
        result = result.filter(r => r.subject_name === subjectName);
      }
      setData(result);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReport(); }, [tab]);

  const exportCSV = () => {
    const params = new URLSearchParams({ format: 'csv' });
    if (fromDate) params.set('from_date', fromDate);
    if (toDate)   params.set('to_date',   toDate);
    if (status)   params.set('status',    status);
    const token = localStorage.getItem('token');
    fetch(`/api/reports/${tab}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const a   = document.createElement('a');
        a.href    = url;
        a.download = `${tab}_report.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const subjectOptions = uniqueSubjectNames(subjects);

  const attendanceCols = [
    { key: 'roll_number',    label: 'Roll No' },
    { key: 'student_name',   label: 'Student' },
    { key: 'class_name',     label: 'Class', render: (v, r) => v ? (r.section ? `${v} ${r.section}` : v) : '—' },
    { key: 'total_days',     label: 'Total Classes' },
    { key: 'present',        label: 'Present' },
    { key: 'absent',         label: 'Absent' },
    { key: 'attendance_pct', label: '%', render: v => `${v}%` },
  ];

  const resultsCols = [
    { key: 'roll_number',    label: 'Roll No' },
    { key: 'student_name',   label: 'Student' },
    { key: 'subject_name',   label: 'Subject' },
    { key: 'exam_name',      label: 'Exam' },
    { key: 'marks_obtained', label: 'Marks', render: (v, r) => `${v}/${r.max_marks}` },
    { key: 'percentage',     label: '%',     render: v => `${v}%` },
    { key: 'grade',          label: 'Grade' },
  ];

  const feesCols = [
    { key: 'roll_number',  label: 'Roll No' },
    { key: 'student_name', label: 'Student' },
    { key: 'fee_type',     label: 'Fee Type' },
    { key: 'amount',       label: 'Amount',  render: v => `₹${Number(v).toLocaleString()}` },
    { key: 'paid_amount',  label: 'Paid',    render: v => `₹${Number(v).toLocaleString()}` },
    { key: 'balance',      label: 'Balance', render: v => `₹${Number(v).toLocaleString()}` },
    { key: 'status',       label: 'Status' },
    { key: 'due_date',     label: 'Due Date' },
  ];

  const colsMap = { attendance: attendanceCols, results: resultsCols, fees: feesCols };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Reports & Analytics</h2>
          <p className="text-gray-500 text-sm">Generate and export reports</p>
        </div>
        <button onClick={exportCSV} className="btn-secondary flex items-center gap-2 self-start">
          <ArrowDownTrayIcon className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => { setTab(t); setData([]); setSubjectName(''); }}
            className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition-colors ${
              tab === t
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-4 items-end">

        {/* Subject filter — shown for attendance and results */}
        {(tab === 'attendance' || tab === 'results') && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Subject</label>
            <select
              className="input-field w-44"
              value={subjectName}
              onChange={e => setSubjectName(e.target.value)}
            >
              <option value="">All Subjects</option>
              {subjectOptions.map(s => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Date range — attendance only */}
        {tab === 'attendance' && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">From</label>
              <input type="date" className="input-field" value={fromDate}
                onChange={e => setFromDate(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">To</label>
              <input type="date" className="input-field" value={toDate}
                onChange={e => setToDate(e.target.value)} />
            </div>
          </>
        )}

        {/* Status filter — fees only */}
        {tab === 'fees' && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
            <select className="input-field w-36" value={status}
              onChange={e => setStatus(e.target.value)}>
              <option value="">All</option>
              {['paid','partial','pending','overdue'].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        )}

        <button onClick={fetchReport} className="btn-primary">Generate</button>
      </div>

      {/* Results table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800 capitalize">{tab} Report</h3>
          <span className="text-sm text-gray-400">{data.length} records</span>
        </div>
        <Table columns={colsMap[tab]} data={data} loading={loading} />
      </div>
    </div>
  );
}
