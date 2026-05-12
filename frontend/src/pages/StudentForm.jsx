import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api  from '../services/api';
import toast from 'react-hot-toast';

export default function StudentForm() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const isEdit     = Boolean(id);
  const [classes,  setClasses]  = useState([]);
  const [loading,  setLoading]  = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  useEffect(() => {
    api.get('/classes').then(r => setClasses(r.data.data));
    if (isEdit) {
      api.get(`/students/${id}`).then(r => {
        const s = r.data.data;
        reset({
          roll_number:    s.roll_number,
          first_name:     s.first_name,
          last_name:      s.last_name,
          email:          s.email,
          phone:          s.phone,
          date_of_birth:  s.date_of_birth?.slice(0,10),
          gender:         s.gender,
          class_id:       s.class_id,
          address:        s.address,
          guardian_name:  s.guardian_name,
          guardian_phone: s.guardian_phone,
          admission_date: s.admission_date?.slice(0,10),
        });
      });
    }
  }, [id, isEdit, reset]);

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/students/${id}`, data);
        toast.success('Student updated');
      } else {
        await api.post('/students', data);
        toast.success('Student created');
      }
      navigate('/students');
    } catch (err) {
      const errs = err.response?.data?.errors;
      if (errs) errs.forEach(e => toast.error(e.message));
    } finally {
      setLoading(false);
    }
  };

  const Field = ({ label, name, type = 'text', required, options, ...rest }) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {options ? (
        <select className={`input-field ${errors[name] ? 'border-red-400' : ''}`}
          {...register(name, required ? { required: `${label} is required` } : {})} {...rest}>
          <option value="">Select…</option>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input type={type} className={`input-field ${errors[name] ? 'border-red-400' : ''}`}
          {...register(name, required ? { required: `${label} is required` } : {})} {...rest} />
      )}
      {errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name].message}</p>}
    </div>
  );

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Student' : 'Add Student'}</h2>
        <p className="text-gray-500 text-sm mt-1">{isEdit ? 'Update student information' : 'Register a new student'}</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-6">
        {/* Personal info */}
        <div>
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Personal Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Roll Number"  name="roll_number"   required />
            <Field label="First Name"   name="first_name"    required />
            <Field label="Last Name"    name="last_name"     required />
            <Field label="Email"        name="email"         type="email" required />
            <Field label="Phone"        name="phone" />
            <Field label="Date of Birth" name="date_of_birth" type="date" />
            <Field label="Gender" name="gender" options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'other', label: 'Other' },
            ]} />
            <Field label="Class" name="class_id" required options={
              classes.map(c => ({ value: c.id, label: c.section ? `${c.name} - ${c.section}` : c.name }))
            } />
            <Field label="Admission Date" name="admission_date" type="date" />
          </div>
          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <textarea className="input-field" rows={2} {...register('address')} />
          </div>
        </div>

        {/* Guardian info */}
        <div>
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">Guardian Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Guardian Name"  name="guardian_name" />
            <Field label="Guardian Phone" name="guardian_phone" />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Saving…' : isEdit ? 'Update Student' : 'Create Student'}
          </button>
          <button type="button" onClick={() => navigate('/students')} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
