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
            moduleName="BorlaPass (Citizen Waste)"
            remoteName="borlaPassMf"
            pageTitle="My Smart Bin & BorlaPass Plan"
            routePath="/borlapass"
            endpoints={['GET /api/v1/waste/bins', 'GET /api/v1/subscriptions', 'POST /api/v1/subscriptions']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
      <Route
        path="business"
        element={
          <PlaceholderPage
            moduleName="BorlaPass (Citizen Waste)"
            remoteName="borlaPassMf"
            pageTitle="Commercial Multi-Bin Compound"
            routePath="/borlapass/business"
            endpoints={['GET /api/v1/waste/bins', 'GET /api/v1/subscriptions']}
            roles={['AMA_ADMIN', 'BUSINESS_OWNER']}
          />
        }
      />
      <Route
        path="report"
        element={
          <PlaceholderPage
            moduleName="BorlaPass (Citizen Waste)"
            remoteName="borlaPassMf"
            pageTitle="Report Overflowing Bin"
            routePath="/borlapass/report"
            endpoints={['POST /api/v1/telemetry/ingest']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
    </Routes>
  );
}
