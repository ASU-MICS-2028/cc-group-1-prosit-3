import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Allowed, RemoteRoot } from '@smartcity/design';
import './index.css';
import { Compare } from './pages/Compare';
import { Growth } from './pages/Growth';
import { NewScenario } from './pages/NewScenario';
import { Saved } from './pages/Saved';
import { WhatIf } from './pages/WhatIf';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Allowed roles={['AMA_ADMIN']}>
        <Routes>
          <Route index element={<WhatIf />} />
          <Route path="saved" element={<Saved />} />
          <Route path="new" element={<NewScenario />} />
          <Route path="growth" element={<Growth />} />
          <Route path="compare" element={<Compare />} />
          <Route path="*" element={<Navigate to="/planning" replace />} />
        </Routes>
      </Allowed>
    </RemoteRoot>
  );
}
