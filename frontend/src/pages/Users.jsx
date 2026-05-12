import React, { useEffect, useState } from 'react';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import Table  from '../components/Table';
import Modal  from '../components/Modal';
import api    from '../services/api';
import toast  from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const ROLE_BADGE = { admin: 'badge-danger', teacher: 'badge-info', student: 'badge-success' };

export default function Users() {
  const { user: me } = useAuth();
  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser,  setEditUser]  = useState(null);
  const [form, setForm] = useState({ name:'', email:'', password:'', role:'teacher', is_active:1 });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const openCreate = () => {
    setEditUser(null);
    setForm({ name:'', email:'', password:'', role:'teacher', is_active:1 });
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditUser(u);
    setForm({ name: u.name, email: u.email, password:'', role: u.role, is_active: u.is_active });
    setShowModal(true);
  };

  const save = async () => {
    try {
      if (editUser) {
        await api.put(`/users/${editUser.id}`, form);
        toast.success('User updated');
      } else {
        await api.post('/users', form);
        toast.success('User created');
      }
      setShowModal(false);
      fetchUsers();
    } catch {}
  };

  const deactivate = async (id) => {
    if (!window.confirm('Deactivate this user?')) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success('User deactivated');
      fetchUsers();
    } catch {}
  };

  const columns = [
    { key: 'name',       label: 'Name' },
    { key: 'email',      label: 'Email' },
    { key: 'role',       label: 'Role',   render: v => <span className={ROLE_BADGE[v]}>{v}</span> },
    { key: 'is_active',  label: 'Status', render: v => v ? <span className="badge-success">Active</span> : <span className="badge-danger">Inactive</span> },
    { key: 'created_at', label: 'Created', render: v => v?.slice(0,10) },
    {
      key: 'actions', label: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <button onClick={() => openEdit(row)} className="text-blue-600 hover:text-blue-800 p-1">
            <PencilIcon className="w-4 h-4" />
          </button>
          {row.id !== me?.id && (
            <button onClick={() => deactivate(row.id)} className="text-red-500 hover:text-red-700 p-1">
              <TrashIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
          <p className="text-gray-500 text-sm">Manage system users and roles</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2 self-start">
          <PlusIcon className="w-4 h-4" /> Add User
        </button>
      </div>

      <div className="card p-0 overflow-hidden">
        <Table columns={columns} data={users} loading={loading} />
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editUser ? 'Edit User' : 'Add User'}>
        <div className="space-y-4">
          {[
            { label: 'Full Name', key: 'name',  type: 'text' },
            { label: 'Email',     key: 'email', type: 'email' },
          ].map(f => (
            <div key={f.key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
              <input type={f.type} className="input-field" value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} />
            </div>
          ))}
          {!editUser && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input type="password" className="input-field" value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select className="input-field" value={form.role}
              onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
              {['admin','teacher','student'].map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          {editUser && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select className="input-field" value={form.is_active}
                onChange={e => setForm(p => ({ ...p, is_active: parseInt(e.target.value) }))}>
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </select>
            </div>
          )}
          <button onClick={save} className="btn-primary w-full">
            {editUser ? 'Update User' : 'Create User'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
