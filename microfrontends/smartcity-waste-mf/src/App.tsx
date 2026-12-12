import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PlaceholderPage } from './shared/components/PlaceholderPage';

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route
        path="ops"
        element={
          <PlaceholderPage
            moduleName="BorlaOps & BorlaFleet"
            remoteName="wasteMf"
            pageTitle="BorlaOps · AMA Sanitation Dashboard"
            routePath="/waste/ops"
            endpoints={['GET /api/v1/waste/bins', 'GET /api/v1/analytics/mapreduce', 'GET /api/v1/subscriptions']}
            roles={['AMA_ADMIN', 'WASTE_OFFICIAL']}
          />
        }
      />
      <Route
        path="driver"
        element={
          <PlaceholderPage
            moduleName="BorlaOps & BorlaFleet"
            remoteName="wasteMf"
            pageTitle="BorlaFleet · Waste Driver Dispatch"
            routePath="/waste/driver"
            endpoints={['GET /api/v1/waste/dispatch', 'POST /api/v1/waste/bins/{binId}/collect']}
            roles={['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER']}
          />
        }
      />
      <Route path="*" element={<Navigate to="ops" replace />} />
    </Routes>
  );
}
