import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RemoteRoot } from '@smartcity/design';
import './index.css';
import { Alerts } from './pages/Alerts';
import { Report } from './pages/Report';
import { Status } from './pages/Status';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<Status />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="report" element={<Report />} />
        <Route path="*" element={<Navigate to="/myfeeder" replace />} />
      </Routes>
    </RemoteRoot>
  );
}
