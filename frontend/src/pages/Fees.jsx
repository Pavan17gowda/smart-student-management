import React, { useEffect, useState } from 'react';
import { PlusIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';
import Table           from '../components/Table';
import Modal           from '../components/Modal';
import StudentFeeModal from '../components/StudentFeeModal';
import api    from '../services/api';
import toast  from 'react-hot-toast';

const STATUS_BADGE = {
  paid:    'badge-success',
  partial: 'badge-warning',
  pending: 'badge-info',
  overdue: 'badge-danger',
};

export default function Fees() {
  const [fees,      setFees]      = useState([]);
  const [feeTypes,  setFeeTypes]  = useState([]);
  const [students,  setStudents]  = useState([]);
  const [summary,   setSummary]   = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [selectedFeeStudent, setSelectedFeeStudent] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedFee,  setSelectedFee]  = useState(null);

  const [addForm, setAddForm] = useState({ student_id:'', fee_type_id:'', amount:'', due_date:'' });
  const [payForm, setPayForm] = useState({ paid_amount:'', payment_method:'cash', transaction_id:'' });

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [f, ft, st, sm] = await Promise.all([
        api.get('/fees', { params: statusFilter ? { status: statusFilter } : {} }),
        api.get('/fees/types'),
        api.get('/students', { params: { limit: 200 } }),
        api.get('/fees/summary'),
      ]);
      setFees(f.data.data);
      setFeeTypes(ft.data.data);
      setStudents(st.data.data);
      setSummary(sm.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [statusFilter]);

  const createFee = async () => {
    try {
      await api.post('/fees', addForm);
      toast.success('Fee record created');
      setShowAddModal(false);
      fetchAll();
    } catch {}
  };

  const recordPayment = async () => {
    try {
      await api.put(`/fees/${selectedFee.id}/pay`, payForm);
      toast.success('Payment recorded');
      setShowPayModal(false);
      fetchAll();
    } catch {}
  };

  const openPayModal = (fee) => {
    setSelectedFee(fee);
    setPayForm({ paid_amount: fee.balance, payment_method: 'cash', transaction_id: '' });
    setShowPayModal(true);
  };

  const columns = [
    { key: 'roll_number',   label: 'Roll No' },
    {
      key: 'student_name',  label: 'Student',
      render: (v, row) => (
        <button
          onClick={() => setSelectedFeeStudent({ id: row.student_id, name: v, roll: row.roll_number })}
          className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left"
        >
          {v}
        </button>
      ),
    },
    { key: 'fee_type_name', label: 'Fee Type' },
    { key: 'amount',        label: 'Amount',  render: v => `₹${Number(v).toLocaleString()}` },
    { key: 'paid_amount',   label: 'Paid',    render: v => `₹${Number(v).toLocaleString()}` },
    { key: 'balance',       label: 'Balance', render: v => `₹${Number(v).toLocaleString()}` },
    { key: 'due_date',      label: 'Due Date' },
    { key: 'status', label: 'Status', render: v => <span className={STATUS_BADGE[v]}>{v}</span> },
    {
      key: 'actions', label: 'Actions',
      render: (_, row) => row.status !== 'paid' ? (
        <button onClick={() => openPayModal(row)} className="text-green-600 hover:text-green-800 flex items-center gap-1 text-xs font-medium">
          <CurrencyDollarIcon className="w-4 h-4" /> Pay
        </button>
      ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Fee Management</h2>
          <p className="text-gray-500 text-sm">Track and collect student fees</p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="btn-primary flex items-center gap-2 self-start">
          <PlusIcon className="w-4 h-4" /> Add Fee Record
        </button>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Fees',   value: `₹${Number(summary.total_fees||0).toLocaleString()}`,      color: 'text-gray-800' },
            { label: 'Collected',    value: `₹${Number(summary.total_collected||0).toLocaleString()}`, color: 'text-green-600' },
            { label: 'Pending',      value: `₹${Number(summary.total_pending||0).toLocaleString()}`,   color: 'text-yellow-600' },
            { label: 'Overdue',      value: summary.overdue_count || 0,                                color: 'text-red-600' },
          ].map(s => (
            <div key={s.label} className="card text-center">
              <p className="text-xs text-gray-500 mb-1">{s.label}</p>
              <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filter */}
      <div className="card p-4">
        <label className="block text-xs font-medium text-gray-500 mb-1">Filter by Status</label>
        <select className="input-field w-48" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All</option>
          {['paid','partial','pending','overdue'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card p-0 overflow-hidden">
        <Table columns={columns} data={fees} loading={loading} />
      </div>

      {/* Add Fee Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Fee Record">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Student</label>
            <select className="input-field" value={addForm.student_id}
              onChange={e => setAddForm(p => ({ ...p, student_id: e.target.value }))}>
              <option value="">Select student</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.roll_number})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fee Type</label>
            <select className="input-field" value={addForm.fee_type_id}
              onChange={e => {
                const ft = feeTypes.find(f => f.id === parseInt(e.target.value));
                setAddForm(p => ({ ...p, fee_type_id: e.target.value, amount: ft?.amount || '' }));
              }}>
              <option value="">Select type</option>
              {feeTypes.map(f => <option key={f.id} value={f.id}>{f.name} (₹{f.amount})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
            <input type="number" className="input-field" value={addForm.amount}
              onChange={e => setAddForm(p => ({ ...p, amount: e.target.value }))} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
            <input type="date" className="input-field" value={addForm.due_date}
              onChange={e => setAddForm(p => ({ ...p, due_date: e.target.value }))} />
          </div>
          <button onClick={createFee} className="btn-primary w-full">Create Fee Record</button>
        </div>
      </Modal>

      {/* Pay Modal */}
      <Modal isOpen={showPayModal} onClose={() => setShowPayModal(false)} title="Record Payment">
        {selectedFee && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg text-sm">
              <p><span className="font-medium">Student:</span> {selectedFee.student_name}</p>
              <p><span className="font-medium">Fee Type:</span> {selectedFee.fee_type_name}</p>
              <p><span className="font-medium">Balance:</span> ₹{Number(selectedFee.balance).toLocaleString()}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount Paying</label>
              <input type="number" className="input-field" value={payForm.paid_amount}
                onChange={e => setPayForm(p => ({ ...p, paid_amount: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
              <select className="input-field" value={payForm.payment_method}
                onChange={e => setPayForm(p => ({ ...p, payment_method: e.target.value }))}>
                {['cash','bank_transfer','online','cheque'].map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Transaction ID (optional)</label>
              <input type="text" className="input-field" value={payForm.transaction_id}
                onChange={e => setPayForm(p => ({ ...p, transaction_id: e.target.value }))} />
            </div>
            <button onClick={recordPayment} className="btn-success w-full">Record Payment</button>
          </div>
        )}
      </Modal>

      {/* Student Fee Detail Modal */}
      <StudentFeeModal
        studentId={selectedFeeStudent?.id}
        studentName={selectedFeeStudent?.name}
        rollNo={selectedFeeStudent?.roll}
        onClose={() => setSelectedFeeStudent(null)}
      />
    </div>
  );
}
