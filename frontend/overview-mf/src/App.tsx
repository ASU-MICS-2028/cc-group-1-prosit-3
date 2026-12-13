import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Allowed, RemoteRoot } from '@smartcity/design';
import './index.css';
import { CityDashboard } from './pages/CityDashboard';
import { Alerts } from './pages/Alerts';
import { Emergency } from './pages/Emergency';
import { Water } from './pages/Water';
import { WaterPressure } from './pages/WaterPressure';
import { AiChanges } from './pages/AiChanges';
import { Audit } from './pages/Audit';
import { Ablations } from './pages/Ablations';
import { Impact } from './pages/Impact';
import { Revenue } from './pages/Revenue';
import { Simulator } from './pages/Simulator';

const ADMIN = ['AMA_ADMIN'];

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<CityDashboard />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="emergency" element={<Emergency />} />
        <Route path="water" element={<Water />} />
        <Route path="simulator" element={<Simulator />} />
        <Route path="water-pressure" element={<WaterPressure />} />
        <Route path="ai" element={<AiChanges />} />
        <Route path="audit" element={<Allowed roles={ADMIN}><Audit /></Allowed>} />
        <Route path="ablations" element={<Ablations />} />
        <Route path="impact" element={<Allowed roles={ADMIN}><Impact /></Allowed>} />
        <Route path="revenue" element={<Allowed roles={ADMIN}><Revenue /></Allowed>} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </RemoteRoot>
  );
}
