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
            moduleName="MyFeeder (Citizen Power)"
            remoteName="myFeederMf"
            pageTitle="Neighborhood Feeder Voltage Health"
            routePath="/myfeeder"
            endpoints={['GET /api/v1/energy/state']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
      <Route
        path="alerts"
        element={
          <PlaceholderPage
            moduleName="MyFeeder (Citizen Power)"
            remoteName="myFeederMf"
            pageTitle="Voltage Sag & Maintenance Advisories"
            routePath="/myfeeder/alerts"
            endpoints={['GET /api/v1/energy/state', 'GET /api/v1/analytics/estimation']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
      <Route
        path="report"
        element={
          <PlaceholderPage
            moduleName="MyFeeder (Citizen Power)"
            remoteName="myFeederMf"
            pageTitle="Report Power Outage or Flicker"
            routePath="/myfeeder/report"
            endpoints={['POST /api/v1/telemetry/ingest']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
    </Routes>
  );
}
