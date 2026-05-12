import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import api   from '../services/api';

const STATUS_BADGE = {
  present: 'badge-success',
  absent:  'badge-danger',
  late:    'badge-warning',
  excused: 'badge-gray',
};

const SUBJECTS = ['Kannada', 'English', 'Hindi', 'Science', 'Mathematics', 'Social'];

// Get last 30 calendar days (today inclusive)
function last30Days() {
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export default function StudentAttendanceModal({ student, onClose }) {
  const [records,  setRecords]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [activeSubject, setActiveSubject] = useState('All');

  const days = last30Days();
  const today = days[days.length - 1];

  useEffect(() => {
    if (!student) return;
    setLoading(true);

    const from = days[0];
    const to   = today;

    api.get('/attendance', {
      params: {
        student_id: student.id,
        from_date:  from,
        to_date:    to,
      },
    })
      .then(r => setRecords(r.data.data))
      .finally(() => setLoading(false));
  }, [student]);

  if (!student) return null;

  // Build lookup: date → subject → status
  const lookup = {};
  records.forEach(r => {
    if (!lookup[r.date]) lookup[r.date] = {};
    lookup[r.date][r.subject_name] = r.status;
  });

  // Filter subjects for tab view
  const displaySubjects = activeSubject === 'All' ? SUBJECTS : [activeSubject];

  // Summary stats per subject
  const subjectStats = SUBJECTS.map(subj => {
    const subjRecords = records.filter(r => r.subject_name === subj);
    const present  = subjRecords.filter(r => r.status === 'present').length;
    const absent   = subjRecords.filter(r => r.status === 'absent').length;
    const late     = subjRecords.filter(r => r.status === 'late').length;
    const total    = subjRecords.length;
    const pct      = total > 0 ? Math.round((present / total) * 100) : 0;
    return { subj, present, absent, late, total, pct };
  });

  // Overall stats
  const overallPresent = records.filter(r => r.status === 'present').length;
  const overallTotal   = records.length;
  const overallPct     = overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 100) : 0;

  // School days in past 30 (Mon–Fri only)
  const schoolDaysInRange = days.filter(d => {
    const dow = new Date(d + 'T00:00:00').getDay();
    return dow !== 0 && dow !== 6;
  });

  return (
    <Modal
      isOpen={!!student}
      onClose={onClose}
      title={`${student.full_name} — Attendance (Past 30 Days)`}
      size="xl"
    >
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-5">

          {/* Student info strip */}
          <div className="flex flex-wrap gap-4 p-3 bg-blue-50 rounded-lg text-sm">
            <span><span className="font-medium text-gray-600">Roll No:</span> {student.roll_number}</span>
            <span><span className="font-medium text-gray-600">Class:</span> {student.class_name}{student.section ? ` ${student.section}` : ''}</span>
            <span><span className="font-medium text-gray-600">Period:</span> {days[0]} → {today}</span>
          </div>

          {/* Overall summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <p className="text-2xl font-bold text-green-600">{overallPct}%</p>
              <p className="text-xs text-gray-500 mt-0.5">Overall Attendance</p>
            </div>
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <p className="text-2xl font-bold text-blue-600">{overallPresent}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Present</p>
            </div>
            <div className="text-center p-3 bg-red-50 rounded-lg">
              <p className="text-2xl font-bold text-red-500">
                {records.filter(r => r.status === 'absent').length}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">Total Absent</p>
            </div>
          </div>

          {/* Per-subject summary bars */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-3">Subject-wise Summary</h4>
            <div className="space-y-2">
              {subjectStats.map(({ subj, present, absent, late, total, pct }) => (
                <div key={subj} className="flex items-center gap-3">
                  <span className="text-sm text-gray-700 w-24 flex-shrink-0">{subj}</span>
                  <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                    <div
                      className={`h-4 rounded-full transition-all ${
                        pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-400' : 'bg-red-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className={`text-xs font-semibold w-10 text-right ${
                    pct >= 75 ? 'text-green-600' : pct >= 50 ? 'text-yellow-600' : 'text-red-500'
                  }`}>{pct}%</span>
                  <span className="text-xs text-gray-400 w-24 text-right">
                    {present}P / {absent}A {late > 0 ? `/ ${late}L` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Subject tabs */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Daily Records</h4>
            <div className="flex flex-wrap gap-1 mb-3">
              {['All', ...SUBJECTS].map(s => (
                <button
                  key={s}
                  onClick={() => setActiveSubject(s)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    activeSubject === s
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Calendar-style grid */}
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs border-collapse">
                <thead>
                  <tr>
                    <th className="text-left py-1.5 px-2 text-gray-500 font-medium w-24 sticky left-0 bg-white">Date</th>
                    {displaySubjects.map(s => (
                      <th key={s} className="py-1.5 px-2 text-gray-500 font-medium text-center min-w-[80px]">{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {schoolDaysInRange.map(day => {
                    const dayData = lookup[day] || {};
                    const isToday = day === today;
                    return (
                      <tr
                        key={day}
                        className={`border-t border-gray-50 ${isToday ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                      >
                        <td className={`py-1.5 px-2 font-medium sticky left-0 ${isToday ? 'bg-blue-50 text-blue-700' : 'bg-white text-gray-600'}`}>
                          {day.slice(5)} {isToday && <span className="text-blue-400">(today)</span>}
                        </td>
                        {displaySubjects.map(subj => {
                          const status = dayData[subj];
                          return (
                            <td key={subj} className="py-1.5 px-2 text-center">
                              {status ? (
                                <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                                  status === 'present' ? 'bg-green-100 text-green-700'
                                  : status === 'absent'  ? 'bg-red-100 text-red-700'
                                  : status === 'late'    ? 'bg-yellow-100 text-yellow-700'
                                  : 'bg-gray-100 text-gray-600'
                                }`}>
                                  {status === 'present' ? '✓' : status === 'absent' ? '✗' : status === 'late' ? 'L' : 'E'}
                                </span>
                              ) : (
                                <span className="text-gray-200">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="flex gap-4 mt-3 text-xs text-gray-500">
              <span><span className="inline-block w-4 h-4 bg-green-100 text-green-700 rounded text-center leading-4 mr-1">✓</span>Present</span>
              <span><span className="inline-block w-4 h-4 bg-red-100 text-red-700 rounded text-center leading-4 mr-1">✗</span>Absent</span>
              <span><span className="inline-block w-4 h-4 bg-yellow-100 text-yellow-700 rounded text-center leading-4 mr-1">L</span>Late</span>
              <span><span className="inline-block w-4 h-4 bg-gray-100 text-gray-600 rounded text-center leading-4 mr-1">E</span>Excused</span>
            </div>
          </div>

        </div>
      )}
    </Modal>
  );
}
