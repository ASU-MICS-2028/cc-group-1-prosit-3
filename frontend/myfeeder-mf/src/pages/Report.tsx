import React from 'react';
import { ReportFlow } from '@smartcity/design';

export function Report(): React.ReactElement {
  return (
    <ReportFlow
      title="Report a power problem"
      categories={['outage', 'light', 'other']}
      initial="outage"
      zoneId="EAST_LEGON"
      place="14 Lagos Avenue, East Legon"
      back={{ to: '/myfeeder', label: 'Back to MyFeeder' }}
      trackTo="/citizen/reports"
      homeTo="/myfeeder"
    />
  );
}
