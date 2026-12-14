import React from 'react';
import { ReportFlow } from '@smartcity/design';

export function Report(): React.ReactElement {
  return (
    <ReportFlow
      title="Report a bin"
      categories={['bin', 'rubbish', 'drain', 'other']}
      initial="bin"
      back={{ to: '/borlapass', label: 'Back to BorlaPass' }}
      trackTo="/citizen/reports"
      homeTo="/borlapass"
    />
  );
}
