import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RemoteRoot } from '@smartcity/design';
import './index.css';
import { Planner } from './pages/Planner';
import { Report } from './pages/Report';
import { Roads } from './pages/Roads';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<Roads />} />
        <Route path="planner" element={<Planner />} />
        <Route path="report" element={<Report />} />
        <Route path="*" element={<Navigate to="/accramove" replace />} />
      </Routes>
    </RemoteRoot>
  );
}
