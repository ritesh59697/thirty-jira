import React, { useEffect, useState } from 'react';
import ForgeReconciler, { DynamicTable, EmptyState, Inline, Link, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Text, Box, xcss } from '@forge/react';
import { call, daysText, fmtDate, Stat, StateLozenge } from './shared';

const page = xcss({ padding: 'space.300', maxWidth: '1200px' });

function App() {
  const [cases, setCases] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { call('listCases').then(setCases).catch((e) => setError(e.message)); }, []);

  let body;
  if (error) body = <SectionMessage appearance="warning" title="Thirty"><Text>{error}</Text></SectionMessage>;
  else if (!cases) body = <Inline alignInline="center"><Spinner label="Loading requests" /></Inline>;
  else if (!cases.length) {
    body = <EmptyState header="No data requests yet" description="Open any Jira or JSM issue that holds a data subject request and start the clock from the Thirty panel." />;
  } else {
    const open = cases.filter((c) => c.clock.state !== 'closed');
    const count = (s) => open.filter((c) => c.clock.state === s).length;
    const head = { cells: [
      { key: 'req', content: 'Request', isSortable: true },
      { key: 'who', content: 'Subject' },
      { key: 'due', content: 'Due', isSortable: true },
      { key: 'time', content: 'Time used' },
      { key: 'work', content: 'Decided' },
      { key: 'gate', content: 'Can close?' },
    ] };
    const rows = cases.map((c) => ({
      key: c.issueKey,
      cells: [
        { key: 'req', content: <Stack space="space.050"><Link href={`/browse/${c.issueKey}`}>{c.issueKey}</Link><Text size="small" color="color.text.subtle">{c.type}</Text></Stack> },
        { key: 'who', content: <Text>{`${c.subject}${c.identifierCount > 1 ? ` +${c.identifierCount - 1}` : ''}`}</Text> },
        { key: 'due', content: <Stack space="space.050"><Inline space="space.100" alignBlock="center"><StateLozenge clock={c.clock} />{c.clock.state === 'closed' ? null : <Text>{daysText(c.clock)}</Text>}</Inline><Text size="small" color="color.text.subtle">{`${fmtDate(c.clock.dueAt)} · ${c.clock.regime.label}`}</Text></Stack> },
        { key: 'time', content: c.clock.state === 'closed' ? <Text color="color.text.subtlest">—</Text> : <ProgressBar value={c.clock.elapsed} ariaLabel={`Time used on ${c.issueKey}`} /> },
        { key: 'work', content: <Text>{c.sweptAt ? `${c.decided} / ${c.findings}` : 'not swept'}</Text> },
        { key: 'gate', content: c.clock.state === 'closed' ? <Lozenge>closed</Lozenge> : c.blockers.length ? <Lozenge appearance="moved">{`${c.blockers.length} to do`}</Lozenge> : <Lozenge appearance="success">ready</Lozenge> },
      ],
    }));
    body = (
      <Stack space="space.300">
        <Inline space="space.150" shouldWrap>
          <Stat label="Open" value={open.length} />
          <Stat label="Overdue" value={count('overdue')} />
          <Stat label="Due soon" value={count('due_soon')} />
          <Stat label="Ready to close" value={open.filter((c) => !c.blockers.length).length} />
          <Stat label="Closed" value={cases.length - open.length} />
        </Inline>
        <DynamicTable head={head} rows={rows} rowsPerPage={20} />
      </Stack>
    );
  }
  return (
    <Box xcss={page}>
      <Stack space="space.300">
        <Stack space="space.050">
          <Text color="color.text.subtle">Every access and erasure request, its legal deadline, and whether it can close.</Text>
        </Stack>
        {body}
      </Stack>
    </Box>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
