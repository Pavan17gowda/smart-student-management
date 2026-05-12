import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import api   from '../services/api';

const STATUS_STYLE = {
  paid:    { bg: 'bg-green-100  text-green-700',  label: 'Paid' },
  partial: { bg: 'bg-yellow-100 text-yellow-700', label: 'Partial' },
  pending: { bg: 'bg-blue-100   text-blue-700',   label: 'Pending' },
  overdue: { bg: 'bg-red-100    text-red-700',     label: 'Overdue' },
};

export default function StudentFeeModal({ studentId, studentName, rollNo, onClose }) {
  const [fees,    setFees]    = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    setFees([]);
    api.get('/fees', { params: { student_id: studentId } })
      .then(r => setFees(r.data.data))
      .finally(() => setLoading(false));
  }, [studentId]);

  if (!studentId) return null;

  // ── Derived totals ────────────────────────────────────────────────────────
  const totalFees    = fees.reduce((s, f) => s + Number(f.amount),      0);
  const totalPaid    = fees.reduce((s, f) => s + Number(f.paid_amount),  0);
  const totalBalance = totalFees - totalPaid;

  const tuitionFees = fees.filter(f => f.fee_type_name === 'Tuition Fee');
  const otherFees   = fees.filter(f => f.fee_type_name !== 'Tuition Fee');

  const paidCount    = fees.filter(f => f.status === 'paid').length;
  const pendingCount = fees.filter(f => f.status === 'pending').length;
  const overdueCount = fees.filter(f => f.status === 'overdue').length;
  const partialCount = fees.filter(f => f.status === 'partial').length;

  const paidPct = totalFees > 0 ? Math.round((totalPaid / totalFees) * 100) : 0;

  return (
    <Modal
      isOpen={!!studentId}
      onClose={onClose}
      title=""
      size="xl"
    >
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-5 -mt-2">

          {/* ── Header ───────────────────────────────────────────────────── */}
          <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl text-white">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold flex-shrink-0">
              {studentName?.charAt(0)}
            </div>
            <div>
              <h2 className="text-lg font-bold">{studentName}</h2>
              <p className="text-blue-100 text-sm">{rollNo} · Fee Details</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-blue-100 text-xs">Payment Progress</p>
              <p className="text-white text-lg font-bold">{paidPct}%</p>
            </div>
          </div>

          {/* ── Summary cards ────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="text-center p-3 bg-gray-50 rounded-xl">
              <p className="text-xl font-bold text-gray-800">₹{totalFees.toLocaleString()}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Fees</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-xl">
              <p className="text-xl font-bold text-green-600">₹{totalPaid.toLocaleString()}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Paid</p>
            </div>
            <div className="text-center p-3 bg-red-50 rounded-xl">
              <p className="text-xl font-bold text-red-500">₹{totalBalance.toLocaleString()}</p>
              <p className="text-xs text-gray-500 mt-0.5">Balance Due</p>
            </div>
            <div className="text-center p-3 bg-blue-50 rounded-xl">
              <p className="text-xl font-bold text-blue-600">{fees.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Records</p>
            </div>
          </div>

          {/* ── Progress bar ─────────────────────────────────────────────── */}
          <div>
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Payment Progress</span>
              <span className="font-medium">{paidPct}% paid</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all ${
                  paidPct >= 80 ? 'bg-green-500' : paidPct >= 50 ? 'bg-yellow-400' : 'bg-red-400'
                }`}
                style={{ width: `${paidPct}%` }}
              />
            </div>
            <div className="flex gap-4 mt-2 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Paid: {paidCount}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" /> Partial: {partialCount}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-400 inline-block" /> Pending: {pendingCount}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Overdue: {overdueCount}
              </span>
            </div>
          </div>

          {/* ── Tuition fee table ─────────────────────────────────────────── */}
          {tuitionFees.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">
                Tuition Fee — Monthly Breakdown
              </h4>
              <div className="overflow-x-auto rounded-lg border border-gray-100">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Month (Due Date)', 'Amount', 'Paid', 'Balance', 'Status', 'Paid On', 'Method'].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {tuitionFees.map((f, i) => {
                      const st = STATUS_STYLE[f.status] || STATUS_STYLE.pending;
                      return (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-3 py-2.5 font-medium text-gray-700 whitespace-nowrap">
                            {f.due_date}
                          </td>
                          <td className="px-3 py-2.5 text-gray-700">
                            ₹{Number(f.amount).toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-green-600 font-medium">
                            ₹{Number(f.paid_amount).toLocaleString()}
                          </td>
                          <td className={`px-3 py-2.5 font-medium ${Number(f.balance) > 0 ? 'text-red-500' : 'text-gray-400'}`}>
                            ₹{Number(f.balance).toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${st.bg}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-gray-500 whitespace-nowrap">
                            {f.paid_date || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-gray-500 capitalize">
                            {f.payment_method?.replace('_', ' ') || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {/* Totals row */}
                  <tfoot className="bg-gray-50 border-t-2 border-gray-200">
                    <tr className="font-bold">
                      <td className="px-3 py-2.5 text-gray-700">Total</td>
                      <td className="px-3 py-2.5 text-gray-800">
                        ₹{tuitionFees.reduce((s,f)=>s+Number(f.amount),0).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-green-600">
                        ₹{tuitionFees.reduce((s,f)=>s+Number(f.paid_amount),0).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-red-500">
                        ₹{tuitionFees.reduce((s,f)=>s+Number(f.balance),0).toLocaleString()}
                      </td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* ── Other fees ───────────────────────────────────────────────── */}
          {otherFees.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">Other Fees</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {otherFees.map((f, i) => {
                  const st = STATUS_STYLE[f.status] || STATUS_STYLE.pending;
                  return (
                    <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                      <div>
                        <p className="font-medium text-gray-800 text-sm">{f.fee_type_name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Due: {f.due_date}</p>
                        {f.paid_date && (
                          <p className="text-xs text-green-500 mt-0.5">Paid: {f.paid_date}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-gray-800">₹{Number(f.amount).toLocaleString()}</p>
                        {Number(f.balance) > 0 && (
                          <p className="text-xs text-red-500">Balance: ₹{Number(f.balance).toLocaleString()}</p>
                        )}
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${st.bg}`}>
                          {st.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Remaining to pay callout ──────────────────────────────────── */}
          {totalBalance > 0 && (
            <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-xl">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <span className="text-red-500 text-lg">₹</span>
              </div>
              <div>
                <p className="font-semibold text-red-700 text-sm">Outstanding Balance</p>
                <p className="text-red-500 text-xs mt-0.5">
                  ₹{totalBalance.toLocaleString()} remaining to be paid
                  {overdueCount > 0 && ` · ${overdueCount} overdue record${overdueCount > 1 ? 's' : ''}`}
                </p>
              </div>
              <p className="ml-auto text-2xl font-bold text-red-600">
                ₹{totalBalance.toLocaleString()}
              </p>
            </div>
          )}

          {totalBalance === 0 && fees.length > 0 && (
            <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-xl">
              <span className="text-2xl">✅</span>
              <div>
                <p className="font-semibold text-green-700 text-sm">All Fees Cleared</p>
                <p className="text-green-500 text-xs mt-0.5">No outstanding balance</p>
              </div>
            </div>
          )}

        </div>
      )}
    </Modal>
  );
}
