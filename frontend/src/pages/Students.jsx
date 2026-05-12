import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon, PencilIcon, TrashIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import Table               from '../components/Table';
import Pagination          from '../components/Pagination';
import StudentProfileModal from '../components/StudentProfileModal';
import api                 from '../services/api';
import { useAuth }         from '../context/AuthContext';
import toast               from 'react-hot-toast';

export default function Students() {
  const { user } = useAuth();
  const [students,        setStudents]        = useState([]);
  const [pagination,      setPagination]      = useState(null);
  const [loading,         setLoading]         = useState(true);
  const [search,          setSearch]          = useState('');
  const [page,            setPage]            = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/students', { params: { page, limit: 10, search } });
      setStudents(res.data.data);
      setPagination(res.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  const handleDelete = async (id) => {
    if (!window.confirm('Deactivate this student?')) return;
    try {
      await api.delete(`/students/${id}`);
      toast.success('Student deactivated');
      fetchStudents();
    } catch {}
  };

  const columns = [
    { key: 'roll_number', label: 'Roll No' },
    {
      key: 'full_name',
      label: 'Name',
      render: (v, row) => (
        <button
          onClick={() => setSelectedStudentId(row.id)}
          className="text-blue-600 hover:text-blue-800 hover:underline font-medium text-left"
        >
          {v}
        </button>
      ),
    },
    { key: 'email',      label: 'Email' },
    {
      key: 'class_name',
      label: 'Class',
      render: (v, row) => v ? (row.section ? `${v} ${row.section}` : v) : '—',
    },
    { key: 'phone',      label: 'Phone' },
    {
      key: 'is_active',
      label: 'Status',
      render: v => v
        ? <span className="badge-success">Active</span>
        : <span className="badge-danger">Inactive</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-2">
          {['admin', 'teacher'].includes(user?.role) && (
            <Link
              to={`/students/${row.id}/edit`}
              className="text-blue-600 hover:text-blue-800 p-1 rounded"
              title="Edit"
            >
              <PencilIcon className="w-4 h-4" />
            </Link>
          )}
          {user?.role === 'admin' && (
            <button
              onClick={() => handleDelete(row.id)}
              className="text-red-500 hover:text-red-700 p-1 rounded"
              title="Deactivate"
            >
              <TrashIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Students</h2>
          <p className="text-gray-500 text-sm">
            Manage student records ·{' '}
            <span className="text-blue-500">Click a name</span> to view full profile
          </p>
        </div>
        {['admin', 'teacher'].includes(user?.role) && (
          <Link to="/students/new" className="btn-primary flex items-center gap-2 self-start">
            <PlusIcon className="w-4 h-4" /> Add Student
          </Link>
        )}
      </div>

      {/* Search */}
      <div className="card p-4">
        <div className="relative max-w-sm">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, roll no, email…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input-field pl-9"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <Table columns={columns} data={students} loading={loading} />
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Student profile modal */}
      <StudentProfileModal
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
