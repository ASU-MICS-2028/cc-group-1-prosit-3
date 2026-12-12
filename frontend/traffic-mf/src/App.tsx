import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RemoteRoot } from '@smartcity/design';
import './index.css';
import { TrafficNow } from './pages/TrafficNow';
import { Signals } from './pages/Signals';
import { Forecast } from './pages/Forecast';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<TrafficNow />} />
        <Route path="signals" element={<Signals />} />
        <Route path="forecast" element={<Forecast />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </RemoteRoot>
  );
}
