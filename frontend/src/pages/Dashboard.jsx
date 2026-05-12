import React, { useEffect, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  UserGroupIcon, UsersIcon, AcademicCapIcon,
  CurrencyDollarIcon, ClipboardDocumentCheckIcon,
} from '@heroicons/react/24/outline';
import StatCard from '../components/StatCard';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const GRADE_COLORS = ['#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899'];

export default function Dashboard() {
  const { user } = useAuth();
  const [stats,     setStats]     = useState(null);
  const [attTrend,  setAttTrend]  = useState([]);
  const [feeData,   setFeeData]   = useState([]);
  const [gradeData, setGradeData] = useState([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/stats'),
      api.get('/dashboard/attendance-trend'),
      api.get('/dashboard/fee-collection'),
      api.get('/dashboard/grade-distribution'),
    ]).then(([s, a, f, g]) => {
      setStats(s.data.data);
      setAttTrend(a.data.data);
      setFeeData(f.data.data);
      setGradeData(g.data.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
        <p className="text-gray-500 text-sm mt-1">Welcome back, {user?.name}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Students"  value={stats?.totalStudents}  icon={UserGroupIcon}  color="blue" />
        <StatCard title="Total Teachers"  value={stats?.totalTeachers}  icon={UsersIcon}      color="green" />
        <StatCard title="Total Classes"   value={stats?.totalClasses}   icon={AcademicCapIcon} color="purple" />
        <StatCard
          title="Fees Collected"
          value={`₹${Number(stats?.feesCollected || 0).toLocaleString()}`}
          icon={CurrencyDollarIcon}
          color="yellow"
          subtitle={`₹${Number(stats?.feesPending || 0).toLocaleString()} pending`}
        />
      </div>

      {/* Today's attendance */}
      {stats?.todayAttendance && (
        <div className="card">
          <div className="flex items-center gap-3 mb-3">
            <ClipboardDocumentCheckIcon className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-800">Today's Attendance</h3>
            <span className="text-xs text-gray-400 ml-auto">Total = {stats.todayAttendance.total ?? 0} records (55 students × 6 subjects)</span>
          </div>
          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-500 inline-block" />
              <span className="text-sm text-gray-600">Present: <strong className="text-blue-600">{stats.todayAttendance.present ?? 0}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-yellow-400 inline-block" />
              <span className="text-sm text-gray-600">Late: <strong className="text-yellow-600">{stats.todayAttendance.late ?? 0}</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500 inline-block" />
              <span className="text-sm text-gray-600">Absent: <strong className="text-red-500">{stats.todayAttendance.absent ?? 0}</strong></span>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-sm font-semibold text-gray-700">
                Total = {(stats.todayAttendance.present ?? 0) + (stats.todayAttendance.late ?? 0) + (stats.todayAttendance.absent ?? 0)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance trend */}
        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-1">Attendance Trend (30 days)</h3>
          <p className="text-xs text-gray-400 mb-4">Total per day = 330 (55 students × 6 subjects)</p>
          {attTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={attTrend} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradPresent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradLate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#f59e0b" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10 }}
                  tickFormatter={d => d.slice(5)}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 10 }} domain={[0, 330]} />
                <Tooltip
                  formatter={(value, name) => [value, name]}
                  labelFormatter={l => `Date: ${l}`}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="present"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#gradPresent)"
                  name="Present"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="late"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#gradLate)"
                  name="Late"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="absent"
                  stroke="#ef4444"
                  strokeWidth={2}
                  fill="none"
                  name="Absent"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-400 text-sm text-center py-10">No attendance data yet</p>
          )}
        </div>

        {/* Fee collection */}
        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">Monthly Fee Collection</h3>
          {feeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={feeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={v => `₹${Number(v).toLocaleString()}`} />
                <Bar dataKey="collected" fill="#3b82f6" radius={[4,4,0,0]} name="Collected" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-400 text-sm text-center py-10">No fee data yet</p>
          )}
        </div>
      </div>

      {/* Grade distribution */}
      {gradeData.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-gray-800 mb-4">Grade Distribution</h3>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={gradeData} dataKey="count" nameKey="grade" cx="50%" cy="50%" outerRadius={80} label={({ grade }) => grade}>
                  {gradeData.map((_, i) => (
                    <Cell key={i} fill={GRADE_COLORS[i % GRADE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
