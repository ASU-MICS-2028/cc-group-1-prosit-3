import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Allowed, RemoteRoot } from '@smartcity/design';
import './index.css';
import { Business } from './pages/Business';
import { MyBin } from './pages/MyBin';
import { Pay } from './pages/Pay';
import { Report } from './pages/Report';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<MyBin />} />
        <Route
          path="business"
          element={
            <Allowed roles={['AMA_ADMIN', 'BUSINESS_OWNER']}>
              <Business />
            </Allowed>
          }
        />
        <Route path="report" element={<Report />} />
        <Route path="pay" element={<Pay />} />
        <Route path="*" element={<Navigate to="/borlapass" replace />} />
      </Routes>
    </RemoteRoot>
  );
}
