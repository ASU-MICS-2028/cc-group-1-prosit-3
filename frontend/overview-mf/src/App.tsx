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
            moduleName="AMA City Command"
            remoteName="overviewMf"
            pageTitle="City Executive Overview"
            routePath="/overview"
            endpoints={['GET /api/v1/analytics/summary', 'GET /api/v1/analytics/mapreduce']}
            roles={['AMA_ADMIN', 'WASTE_OFFICIAL', 'POWER_OFFICIAL', 'TRAFFIC_OFFICIAL']}
          />
        }
      />
      <Route
        path="ablations"
        element={
          <PlaceholderPage
            moduleName="AMA City Command"
            remoteName="overviewMf"
            pageTitle="AWS EMR MapReduce Ablations"
            routePath="/overview/ablations"
            endpoints={['GET /api/v1/analytics/ablations', 'GET /api/v1/analytics/estimation']}
            roles={['AMA_ADMIN', 'WASTE_OFFICIAL', 'POWER_OFFICIAL', 'TRAFFIC_OFFICIAL']}
          />
        }
      />
      <Route
        path="audit"
        element={
          <PlaceholderPage
            moduleName="AMA City Command"
            remoteName="overviewMf"
            pageTitle="Governance, RBAC & Audit Logs"
            routePath="/overview/audit"
            endpoints={['GET /api/v1/audit', 'GET /api/v1/shell/registry?includeAll=true']}
            roles={['AMA_ADMIN']}
          />
        }
      />
    </Routes>
  );
}
