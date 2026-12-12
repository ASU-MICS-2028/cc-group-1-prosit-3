import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RemoteRoot } from '@smartcity/design';
import './index.css';
import { Api } from './pages/Api';
import { Dataset } from './pages/Dataset';
import { Portal } from './pages/Portal';
import { Privacy } from './pages/Privacy';
import { Sdg11 } from './pages/Sdg11';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<Portal />} />
        <Route path="dataset" element={<Dataset />} />
        <Route path="api" element={<Api />} />
        <Route path="sdg11" element={<Sdg11 />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="*" element={<Navigate to="/opendata" replace />} />
      </Routes>
    </RemoteRoot>
  );
}
