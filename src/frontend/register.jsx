import React, { useEffect, useState } from 'react';
import ForgeReconciler, { DynamicTable, EmptyState, Inline, Link, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Text, Box, xcss } from '@forge/react';
import { call, cap, daysText, fmtDate, Stat, StateLozenge } from './shared';

const page = xcss({ paddingBlock: 'space.200', maxWidth: '1200px' });

function App() {
  const [cases, setCases] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { call('listCases').then(setCases).catch((e) => setError(e.message)); }, []);

  let body;
  if (error) body = <SectionMessage appearance="error" title="Could not load data requests"><Text>{error}</Text></SectionMessage>;
  else if (!cases) body = <Inline alignInline="center"><Spinner label="Loading requests" /></Inline>;
  else if (!cases.length) {
    body = <EmptyState header="No data requests yet" description="Open the Jira or JSM issue that holds the request and press Start the request in the Thirty panel." />;
  } else {
    const open = cases.filter((c) => c.clock.state !== 'closed');
    const count = (s) => open.filter((c) => c.clock.state === s).length;
    const head = { cells: [
      { key: 'req', content: 'Request', isSortable: true },
      { key: 'who', content: 'Who is asking' },
      { key: 'due', content: 'Due', isSortable: true },
      { key: 'time', content: 'Time used' },
      { key: 'work', content: 'Findings decided' },
      { key: 'gate', content: 'Next step' },
    ] };
    const rows = cases.map((c) => ({
      key: c.issueKey,
      cells: [
        { key: 'req', content: <Stack space="space.050"><Link href={`/browse/${c.issueKey}`}>{c.issueKey}</Link><Text size="small" color="color.text.subtle">{cap(c.type)}</Text></Stack> },
        { key: 'who', content: <Text>{`${c.subject}${c.identifierCount > 1 ? ` +${c.identifierCount - 1}` : ''}`}</Text> },
        { key: 'due', content: <Stack space="space.050"><Inline space="space.100" alignBlock="center"><StateLozenge clock={c.clock} />{c.clock.state === 'closed' ? null : <Text>{daysText(c.clock)}</Text>}</Inline><Text size="small" color="color.text.subtle">{`${fmtDate(c.clock.dueAt)} · ${c.clock.regime.label}`}</Text></Stack> },
        { key: 'time', content: c.clock.state === 'closed' ? <Text color="color.text.subtlest">—</Text> : <ProgressBar value={c.clock.elapsed} ariaLabel={`Time used on ${c.issueKey}`} /> },
        { key: 'work', content: <Text color={c.sweptAt ? 'color.text' : 'color.text.subtlest'}>{c.sweptAt ? `${c.decided} of ${c.findings}` : 'Not searched'}</Text> },
        { key: 'gate', content: (() => {
          if (c.clock.state === 'closed') return <Text color="color.text.subtlest">Done</Text>;
          const next = c.steps.find((st) => !st.done);
          return next ? <Text>{next.label}</Text> : <Lozenge appearance="success">Ready to close</Lozenge>;
        })() },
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
        <Text color="color.text.subtle">Every access and erasure request, its legal deadline and what is left before it can close.</Text>
        {body}
      </Stack>
    </Box>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
