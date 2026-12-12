import React from 'react';
import { Navigate, Route, Routes as RouterRoutes } from 'react-router-dom';
import { Allowed, RemoteRoot, activeRole } from '@smartcity/design';
import './index.css';
import { Ops } from './pages/Ops';
import { Routes } from './pages/Routes';
import { Driver } from './pages/Driver';

const OFFICE = ['AMA_ADMIN', 'WASTE_OFFICIAL'];

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <RouterRoutes>
        <Route path="ops" element={<Allowed roles={OFFICE}><Ops /></Allowed>} />
        <Route path="routes" element={<Allowed roles={OFFICE}><Routes /></Allowed>} />
        <Route path="driver" element={<Driver />} />
        <Route path="*" element={<Navigate to={activeRole() === 'WASTE_DRIVER' ? 'driver' : 'ops'} replace />} />
      </RouterRoutes>
    </RemoteRoot>
  );
}
