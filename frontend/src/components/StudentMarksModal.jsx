import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import api   from '../services/api';

const GRADE_COLOR = {
  'A+': 'bg-green-100 text-green-700',
  'A':  'bg-green-100 text-green-600',
  'B':  'bg-blue-100 text-blue-700',
  'C':  'bg-yellow-100 text-yellow-700',
  'D':  'bg-orange-100 text-orange-700',
  'F':  'bg-red-100 text-red-700',
};

const SUBJECTS = ['Kannada', 'English', 'Hindi', 'Science', 'Mathematics', 'Social'];

function calcGrade(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

export default function StudentMarksModal({ student, onClose }) {
  const [marks,   setMarks]   = useState([]);
  const [loading, setLoading] = useState(true);

  // Support both {id} (from students list) and {student_id} (from marks aggregate row)
  const studentId = student?.student_id || student?.id;

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    setMarks([]); // clear previous student's data immediately
    api.get('/marks', { params: { student_id: studentId } })
      .then(r => setMarks(r.data.data))
      .finally(() => setLoading(false));
  }, [studentId]); // depend on the actual ID, not the object reference

  if (!student) return null;

  // Resolve display name — aggregate rows use student_name, student list rows use full_name
  const displayName = student.student_name || student.full_name || 'Student';
  const rollNo      = student.roll_number  || '—';

  // Build lookup: subject → { midterm: {marks, grade}, final: {marks, grade} }
  const lookup = {};
  SUBJECTS.forEach(s => { lookup[s] = { midterm: null, final: null }; });

  marks.forEach(m => {
    const subj = m.subject_name;
    const type = m.exam_name?.toLowerCase().includes('mid') ? 'midterm' : 'final';
    if (lookup[subj]) {
      lookup[subj][type] = {
        marks:   m.marks_obtained,
        max:     m.max_marks,
        grade:   m.grade,
        pct:     m.percentage,
      };
    }
  });

  // Totals
  const midTotal   = SUBJECTS.reduce((s, sub) => s + (lookup[sub].midterm?.marks || 0), 0);
  const finalTotal = SUBJECTS.reduce((s, sub) => s + (lookup[sub].final?.marks   || 0), 0);
  const midPct     = Math.round((midTotal   / 600) * 100);
  const finalPct   = Math.round((finalTotal / 600) * 100);

  return (
    <Modal
      isOpen={!!student}
      onClose={onClose}
      title={`${displayName} — Marks Detail`}
      size="lg"
    >
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-5">

          {/* Student info */}
          <div className="flex flex-wrap gap-4 p-3 bg-blue-50 rounded-lg text-sm">
            <span><span className="font-medium text-gray-600">Roll No:</span> {rollNo}</span>
            <span><span className="font-medium text-gray-600">Student:</span> {displayName}</span>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-indigo-50 rounded-xl text-center">
              <p className="text-xs text-gray-500 mb-1">Midterm Total</p>
              <p className="text-3xl font-bold text-indigo-600">{midTotal}<span className="text-lg text-gray-400">/600</span></p>
              <p className="text-sm text-gray-500 mt-1">{midPct}% — <span className={`font-semibold ${midPct>=75?'text-green-600':midPct>=50?'text-yellow-600':'text-red-500'}`}>{calcGrade(midPct)}</span></p>
            </div>
            <div className="p-4 bg-emerald-50 rounded-xl text-center">
              <p className="text-xs text-gray-500 mb-1">Final Total</p>
              <p className="text-3xl font-bold text-emerald-600">{finalTotal}<span className="text-lg text-gray-400">/600</span></p>
              <p className="text-sm text-gray-500 mt-1">{finalPct}% — <span className={`font-semibold ${finalPct>=75?'text-green-600':finalPct>=50?'text-yellow-600':'text-red-500'}`}>{calcGrade(finalPct)}</span></p>
            </div>
          </div>

          {/* Subject-wise table */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-3">Subject-wise Marks</h4>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase">Subject</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-indigo-500 uppercase">Midterm /100</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-indigo-500 uppercase">Grade</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-emerald-500 uppercase">Final /100</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-emerald-500 uppercase">Grade</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-gray-500 uppercase">Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {SUBJECTS.map(subj => {
                    const mid   = lookup[subj].midterm;
                    const final = lookup[subj].final;
                    const improved = mid && final && final.marks > mid.marks;
                    const declined = mid && final && final.marks < mid.marks;
                    return (
                      <tr key={subj} className="border-t border-gray-100 hover:bg-gray-50">
                        <td className="px-3 py-2.5 font-medium text-gray-800">{subj}</td>
                        <td className="px-3 py-2.5 text-center">
                          {mid ? (
                            <span className="font-semibold text-indigo-700">{mid.marks}</span>
                          ) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {mid ? (
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[mid.grade] || 'bg-gray-100 text-gray-600'}`}>
                              {mid.grade}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {final ? (
                            <span className="font-semibold text-emerald-700">{final.marks}</span>
                          ) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {final ? (
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[final.grade] || 'bg-gray-100 text-gray-600'}`}>
                              {final.grade}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center text-lg">
                          {improved ? '📈' : declined ? '📉' : mid && final ? '➡️' : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-gray-200 bg-gray-50 font-bold">
                    <td className="px-3 py-2.5 text-gray-700">Total</td>
                    <td className="px-3 py-2.5 text-center text-indigo-700">{midTotal}/600</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[calcGrade(midPct)] || ''}`}>
                        {calcGrade(midPct)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center text-emerald-700">{finalTotal}/600</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[calcGrade(finalPct)] || ''}`}>
                        {calcGrade(finalPct)}
                      </span>
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

        </div>
      )}
    </Modal>
  );
}
