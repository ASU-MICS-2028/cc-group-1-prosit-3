import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { PlaceholderPage } from './shared/components/PlaceholderPage';

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route
        index
        element={
          <PlaceholderPage
            moduleName="VoltWatch SCADA"
            remoteName="powerMf"
            pageTitle="ECG Live Grid & Voltage SCADA"
            routePath="/power"
            endpoints={['GET /api/v1/energy/state', 'GET /api/v1/analytics/estimation']}
            roles={['AMA_ADMIN', 'POWER_OFFICIAL']}
          />
        }
      />
      <Route
        path="alarms"
        element={
          <PlaceholderPage
            moduleName="VoltWatch SCADA"
            remoteName="powerMf"
            pageTitle="WLS Feeder Fault Alarms"
            routePath="/power/alarms"
            endpoints={['GET /api/v1/energy/state', 'POST /api/v1/telemetry/ingest']}
            roles={['AMA_ADMIN', 'POWER_OFFICIAL']}
          />
        }
      />
    </Routes>
  );
}
