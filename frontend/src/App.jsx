import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';

import Login          from './pages/Login';
import Layout         from './components/Layout';
import Dashboard      from './pages/Dashboard';
import Students       from './pages/Students';
import StudentForm    from './pages/StudentForm';
import Attendance     from './pages/Attendance';
import Marks          from './pages/Marks';
import Fees           from './pages/Fees';
import Reports        from './pages/Reports';
import NotFound       from './pages/NotFound';

function PrivateRoute({ children, roles }) {
  const { user, token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard"  element={<Dashboard />} />
            <Route path="students"   element={<Students />} />
            <Route path="students/new"    element={<PrivateRoute roles={['admin','teacher']}><StudentForm /></PrivateRoute>} />
            <Route path="students/:id/edit" element={<PrivateRoute roles={['admin','teacher']}><StudentForm /></PrivateRoute>} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="marks"      element={<Marks />} />
            <Route path="fees"       element={<PrivateRoute roles={['admin']}><Fees /></PrivateRoute>} />
            <Route path="reports"    element={<PrivateRoute roles={['admin','teacher']}><Reports /></PrivateRoute>} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
