import React from 'react';
import { ReportFlow } from '@smartcity/design';

export function Report(): React.ReactElement {
  return (
    <ReportFlow
      title="Report a bin"
      categories={['bin', 'rubbish', 'drain', 'other']}
      initial="bin"
      zoneId="EAST_LEGON"
      place="14 Lagos Avenue, East Legon"
      back={{ to: '/borlapass', label: 'Back to BorlaPass' }}
      trackTo="/citizen/reports/2481"
      homeTo="/borlapass"
    />
  );
}
