import React, { useState } from 'react';
import { Button, Callout, Card, Fig, Figs, H2, Note, Page } from '@smartcity/design';

export function LeaderView(): React.ReactElement {
  const [endorsed, setEndorsed] = useState(false);
  return (
    <Page title="Jamestown board" sub="Nii Armah · Chair, Jamestown residents' association · linked to the chief's palace" back={{ to: '/community', label: 'Back to have your say' }}>
      <Figs>
        <Fig label="Residents taking part" value="41%" />
        <Fig label="Waiting for your endorsement" value="2" tone="watch" />
        <Fig label="Area fund" value="GH₵ 18k" sub="Left to spend this year" />
      </Figs>
      <Card>
        <H2>Needs your endorsement</H2>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-[20px] border border-line p-4">
            <span className="text-[15px] font-medium">Night flood SMS only when severe</span>
            <span className="text-[13px] text-muted">Residents voted 64% yes, 212 votes. Your endorsement sends it to the AMA.</span>
            {endorsed ? (
              <Callout tone="good">Endorsed and sent to the AMA. Residents will see your endorsement.</Callout>
            ) : (
              <div className="flex gap-2.5">
                <Button onClick={() => setEndorsed(true)}>Endorse</Button>
                <Button variant="secondary">Discuss first</Button>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] border border-line p-4">
            <span className="text-[15px] font-medium">Spend GH₵ 6,000 on drain grates, Bukom</span>
            <span className="text-[13px] text-muted">From the area fund. 88 votes so far, closes 18 Dec.</span>
          </div>
        </div>
      </Card>
      <Card>
        <H2>Add results from a community meeting</H2>
        <p className="text-sm text-muted">Votes taken at a durbar or meeting count the same as votes in the app.</p>
        <Button variant="secondary" className="mt-4">Add meeting results</Button>
      </Card>
      <Note>Sample data.</Note>
    </Page>
  );
}
