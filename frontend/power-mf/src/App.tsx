import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RemoteRoot } from '@smartcity/design';
import './index.css';
import { Grid } from './pages/Grid';
import { Alarms } from './pages/Alarms';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<Grid />} />
        <Route path="alarms" element={<Alarms />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </RemoteRoot>
  );
}
