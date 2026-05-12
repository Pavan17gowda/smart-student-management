import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import api   from '../services/api';

// ── Constants ─────────────────────────────────────────────────────────────────
const SUBJECTS = ['Kannada', 'English', 'Hindi', 'Science', 'Mathematics', 'Social'];

const GRADE_COLOR = {
  'A+': 'bg-green-100 text-green-700',
  'A':  'bg-green-100 text-green-600',
  'B':  'bg-blue-100  text-blue-700',
  'C':  'bg-yellow-100 text-yellow-700',
  'D':  'bg-orange-100 text-orange-700',
  'F':  'bg-red-100   text-red-700',
};

const FEE_STATUS_COLOR = {
  paid:    'bg-green-100 text-green-700',
  partial: 'bg-yellow-100 text-yellow-700',
  pending: 'bg-blue-100  text-blue-700',
  overdue: 'bg-red-100   text-red-700',
};

function calcGrade(pct) {
  if (pct >= 90) return 'A+'; if (pct >= 80) return 'A'; if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';  if (pct >= 50) return 'D'; return 'F';
}

function pctColor(pct) {
  if (pct >= 75) return 'text-green-600';
  if (pct >= 50) return 'text-yellow-600';
  return 'text-red-500';
}

// Last 30 calendar days
function last30Days() {
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

// ── Tab button ────────────────────────────────────────────────────────────────
function Tab({ label, active, onClick, badge }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 ${
        active ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      {label}
      {badge != null && (
        <span className={`text-xs px-1.5 py-0.5 rounded-full ${active ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-600'}`}>
          {badge}
        </span>
      )}
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function StudentProfileModal({ studentId, onClose }) {
  const [activeTab, setActiveTab] = useState('profile');
  const [student,   setStudent]   = useState(null);
  const [marks,     setMarks]     = useState([]);
  const [attendance,setAttendance]= useState([]);
  const [fees,      setFees]      = useState([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    setActiveTab('profile');

    const days = last30Days();
    Promise.all([
      api.get(`/students/${studentId}`),
      api.get('/marks',      { params: { student_id: studentId } }),
      api.get('/attendance', { params: { student_id: studentId, from_date: days[0], to_date: days[days.length - 1] } }),
      api.get('/fees',       { params: { student_id: studentId } }),
    ]).then(([s, m, a, f]) => {
      setStudent(s.data.data);
      setMarks(m.data.data);
      setAttendance(a.data.data);
      setFees(f.data.data);
    }).finally(() => setLoading(false));
  }, [studentId]);

  if (!studentId) return null;

  // ── Derived data ─────────────────────────────────────────────────────────────

  // Marks lookup: subject → { midterm, final }
  const marksLookup = {};
  SUBJECTS.forEach(s => { marksLookup[s] = { midterm: null, final: null }; });
  marks.forEach(m => {
    const type = m.exam_name?.toLowerCase().includes('mid') ? 'midterm' : 'final';
    if (marksLookup[m.subject_name]) marksLookup[m.subject_name][type] = m;
  });
  const midTotal   = SUBJECTS.reduce((s, sub) => s + (marksLookup[sub].midterm?.marks_obtained || 0), 0);
  const finalTotal = SUBJECTS.reduce((s, sub) => s + (marksLookup[sub].final?.marks_obtained   || 0), 0);

  // Attendance summary
  const attTotal   = attendance.length;
  const attPresent = attendance.filter(a => a.status === 'present').length;
  const attAbsent  = attendance.filter(a => a.status === 'absent').length;
  const attLate    = attendance.filter(a => a.status === 'late').length;
  const attPct     = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 0;

  // Attendance by subject (last 30 days)
  const attBySubject = {};
  SUBJECTS.forEach(s => { attBySubject[s] = { present: 0, absent: 0, late: 0, total: 0 }; });
  attendance.forEach(a => {
    if (attBySubject[a.subject_name]) {
      attBySubject[a.subject_name][a.status] = (attBySubject[a.subject_name][a.status] || 0) + 1;
      attBySubject[a.subject_name].total++;
    }
  });

  // Fee summary
  const feeTotalAmt  = fees.reduce((s, f) => s + Number(f.amount),      0);
  const feePaidAmt   = fees.reduce((s, f) => s + Number(f.paid_amount),  0);
  const feeBalance   = feeTotalAmt - feePaidAmt;
  const tuitionFees  = fees.filter(f => f.fee_type_name === 'Tuition Fee');
  const otherFees    = fees.filter(f => f.fee_type_name !== 'Tuition Fee');

  return (
    <Modal isOpen={!!studentId} onClose={onClose} title="" size="xl">
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : student ? (
        <div className="space-y-4 -mt-2">

          {/* ── Profile header ─────────────────────────────────────────────── */}
          <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl text-white">
            <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold flex-shrink-0">
              {student.first_name?.charAt(0)}{student.last_name?.charAt(0)}
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold">{student.first_name} {student.last_name}</h2>
              <p className="text-blue-100 text-sm">{student.roll_number} · {student.class_name}{student.section ? ` ${student.section}` : ''}</p>
              <p className="text-blue-200 text-xs mt-0.5">{student.email}</p>
            </div>
            <div className="ml-auto text-right hidden sm:block">
              <p className="text-blue-100 text-xs">Admission</p>
              <p className="text-white text-sm font-medium">{student.admission_date?.slice(0,10)}</p>
            </div>
          </div>

          {/* ── Tabs ───────────────────────────────────────────────────────── */}
          <div className="flex gap-1 flex-wrap">
            <Tab label="Profile"    active={activeTab==='profile'}    onClick={() => setActiveTab('profile')} />
            <Tab label="Attendance" active={activeTab==='attendance'} onClick={() => setActiveTab('attendance')} badge={attTotal} />
            <Tab label="Marks"      active={activeTab==='marks'}      onClick={() => setActiveTab('marks')}      badge={marks.length} />
            <Tab label="Fees"       active={activeTab==='fees'}       onClick={() => setActiveTab('fees')}       badge={fees.length} />
          </div>

          {/* ══════════════════════════════════════════════════════════════════
              TAB: PROFILE
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Personal */}
                <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Personal Information</h4>
                  {[
                    ['Full Name',     `${student.first_name} ${student.last_name}`],
                    ['Roll Number',   student.roll_number],
                    ['Date of Birth', student.date_of_birth?.slice(0,10) || '—'],
                    ['Gender',        student.gender || '—'],
                    ['Email',         student.email],
                    ['Phone',         student.phone || '—'],
                    ['Address',       student.address || '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex gap-2 text-sm">
                      <span className="text-gray-500 w-28 flex-shrink-0">{label}:</span>
                      <span className="text-gray-800 font-medium break-all">{value}</span>
                    </div>
                  ))}
                </div>
                {/* Academic + Guardian */}
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Academic</h4>
                    {[
                      ['Class',          student.class_name + (student.section ? ` ${student.section}` : '')],
                      ['Admission Date', student.admission_date?.slice(0,10) || '—'],
                      ['Status',         student.is_active ? 'Active' : 'Inactive'],
                    ].map(([label, value]) => (
                      <div key={label} className="flex gap-2 text-sm">
                        <span className="text-gray-500 w-28 flex-shrink-0">{label}:</span>
                        <span className="text-gray-800 font-medium">{value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Guardian</h4>
                    {[
                      ['Name',  student.guardian_name  || '—'],
                      ['Phone', student.guardian_phone || '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="flex gap-2 text-sm">
                        <span className="text-gray-500 w-28 flex-shrink-0">{label}:</span>
                        <span className="text-gray-800 font-medium">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-blue-50 rounded-xl">
                  <p className={`text-2xl font-bold ${pctColor(attPct)}`}>{attPct}%</p>
                  <p className="text-xs text-gray-500 mt-0.5">Attendance (30d)</p>
                </div>
                <div className="text-center p-3 bg-indigo-50 rounded-xl">
                  <p className="text-2xl font-bold text-indigo-600">{midTotal}<span className="text-sm text-gray-400">/600</span></p>
                  <p className="text-xs text-gray-500 mt-0.5">Midterm Total</p>
                </div>
                <div className="text-center p-3 bg-emerald-50 rounded-xl">
                  <p className="text-2xl font-bold text-emerald-600">{finalTotal}<span className="text-sm text-gray-400">/600</span></p>
                  <p className="text-xs text-gray-500 mt-0.5">Final Total</p>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB: ATTENDANCE
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: 'Total',   value: attTotal,   color: 'text-gray-700',   bg: 'bg-gray-50' },
                  { label: 'Present', value: attPresent, color: 'text-green-600',  bg: 'bg-green-50' },
                  { label: 'Absent',  value: attAbsent,  color: 'text-red-500',    bg: 'bg-red-50' },
                  { label: 'Late',    value: attLate,    color: 'text-yellow-600', bg: 'bg-yellow-50' },
                ].map(s => (
                  <div key={s.label} className={`text-center p-3 ${s.bg} rounded-xl`}>
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Overall % bar */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600 font-medium">Overall Attendance</span>
                  <span className={`font-bold ${pctColor(attPct)}`}>{attPct}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div className={`h-3 rounded-full ${attPct>=75?'bg-green-500':attPct>=50?'bg-yellow-400':'bg-red-400'}`}
                    style={{ width: `${attPct}%` }} />
                </div>
              </div>

              {/* Per-subject breakdown */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Subject-wise (Past 30 Days)</h4>
                <div className="space-y-2">
                  {SUBJECTS.map(subj => {
                    const d   = attBySubject[subj];
                    const pct = d.total > 0 ? Math.round((d.present / d.total) * 100) : 0;
                    return (
                      <div key={subj} className="flex items-center gap-3">
                        <span className="text-sm text-gray-700 w-24 flex-shrink-0">{subj}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-3 overflow-hidden">
                          <div className={`h-3 rounded-full ${pct>=75?'bg-green-500':pct>=50?'bg-yellow-400':'bg-red-400'}`}
                            style={{ width: `${pct}%` }} />
                        </div>
                        <span className={`text-xs font-semibold w-10 text-right ${pctColor(pct)}`}>{pct}%</span>
                        <span className="text-xs text-gray-400 w-28 text-right">
                          {d.present}P / {d.absent}A {d.late>0?`/ ${d.late}L`:''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB: MARKS
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'marks' && (
            <div className="space-y-4">
              {/* Totals */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-indigo-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500 mb-1">Midterm Total</p>
                  <p className="text-3xl font-bold text-indigo-600">{midTotal}<span className="text-lg text-gray-400">/600</span></p>
                  <p className="text-sm text-gray-500 mt-1">
                    {Math.round(midTotal/6)}% avg ·{' '}
                    <span className={`font-semibold ${pctColor(Math.round(midTotal/6))}`}>
                      {calcGrade(Math.round(midTotal/6))}
                    </span>
                  </p>
                </div>
                <div className="p-4 bg-emerald-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500 mb-1">Final Total</p>
                  <p className="text-3xl font-bold text-emerald-600">{finalTotal}<span className="text-lg text-gray-400">/600</span></p>
                  <p className="text-sm text-gray-500 mt-1">
                    {Math.round(finalTotal/6)}% avg ·{' '}
                    <span className={`font-semibold ${pctColor(Math.round(finalTotal/6))}`}>
                      {calcGrade(Math.round(finalTotal/6))}
                    </span>
                  </p>
                </div>
              </div>

              {/* Subject table */}
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase">Subject</th>
                      <th className="text-center px-3 py-2 text-xs font-semibold text-indigo-500 uppercase">Midterm</th>
                      <th className="text-center px-3 py-2 text-xs font-semibold text-indigo-500 uppercase">Grade</th>
                      <th className="text-center px-3 py-2 text-xs font-semibold text-emerald-500 uppercase">Final</th>
                      <th className="text-center px-3 py-2 text-xs font-semibold text-emerald-500 uppercase">Grade</th>
                      <th className="text-center px-3 py-2 text-xs font-semibold text-gray-400 uppercase">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SUBJECTS.map(subj => {
                      const mid   = marksLookup[subj].midterm;
                      const final = marksLookup[subj].final;
                      const up    = mid && final && final.marks_obtained > mid.marks_obtained;
                      const down  = mid && final && final.marks_obtained < mid.marks_obtained;
                      return (
                        <tr key={subj} className="border-t border-gray-100 hover:bg-gray-50">
                          <td className="px-3 py-2.5 font-medium text-gray-800">{subj}</td>
                          <td className="px-3 py-2.5 text-center font-semibold text-indigo-700">
                            {mid ? mid.marks_obtained : <span className="text-gray-300">—</span>}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {mid ? <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[mid.grade]||''}`}>{mid.grade}</span> : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center font-semibold text-emerald-700">
                            {final ? final.marks_obtained : <span className="text-gray-300">—</span>}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {final ? <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[final.grade]||''}`}>{final.grade}</span> : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center text-base">
                            {up ? '📈' : down ? '📉' : mid && final ? '➡️' : '—'}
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
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[calcGrade(Math.round(midTotal/6))]||''}`}>
                          {calcGrade(Math.round(midTotal/6))}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center text-emerald-700">{finalTotal}/600</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${GRADE_COLOR[calcGrade(Math.round(finalTotal/6))]||''}`}>
                          {calcGrade(Math.round(finalTotal/6))}
                        </span>
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              TAB: FEES
          ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'fees' && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-gray-50 rounded-xl">
                  <p className="text-2xl font-bold text-gray-800">₹{feeTotalAmt.toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-0.5">Total Fees</p>
                </div>
                <div className="text-center p-3 bg-green-50 rounded-xl">
                  <p className="text-2xl font-bold text-green-600">₹{feePaidAmt.toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-0.5">Paid</p>
                </div>
                <div className="text-center p-3 bg-red-50 rounded-xl">
                  <p className="text-2xl font-bold text-red-500">₹{feeBalance.toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-0.5">Balance</p>
                </div>
              </div>

              {/* Tuition fees table */}
              {tuitionFees.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Tuition Fee — Monthly</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm border-collapse">
                      <thead>
                        <tr className="bg-gray-50">
                          {['Due Date','Amount','Paid','Balance','Status','Paid On','Method'].map(h => (
                            <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tuitionFees.map((f, i) => (
                          <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                            <td className="px-3 py-2 whitespace-nowrap">{f.due_date}</td>
                            <td className="px-3 py-2">₹{Number(f.amount).toLocaleString()}</td>
                            <td className="px-3 py-2 text-green-600 font-medium">₹{Number(f.paid_amount).toLocaleString()}</td>
                            <td className="px-3 py-2 text-red-500">₹{Number(f.balance).toLocaleString()}</td>
                            <td className="px-3 py-2">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${FEE_STATUS_COLOR[f.status]||'bg-gray-100 text-gray-600'}`}>
                                {f.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-gray-500">{f.paid_date || '—'}</td>
                            <td className="px-3 py-2 text-gray-500 capitalize">{f.payment_method || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Other fees */}
              {otherFees.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Other Fees</h4>
                  <div className="space-y-2">
                    {otherFees.map((f, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-sm">
                        <div>
                          <p className="font-medium text-gray-800">{f.fee_type_name}</p>
                          <p className="text-xs text-gray-400">Due: {f.due_date}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-gray-800">₹{Number(f.amount).toLocaleString()}</p>
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${FEE_STATUS_COLOR[f.status]||''}`}>
                            {f.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      ) : (
        <p className="text-center text-gray-400 py-12">Student not found</p>
      )}
    </Modal>
  );
}
