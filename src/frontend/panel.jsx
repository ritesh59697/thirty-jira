import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, ButtonGroup, Code, DatePicker, DynamicTable, EmptyState, Heading, Inline, Label, Link, List, ListItem,
  Lozenge, ProgressBar, SectionMessage, Select, Spinner, Stack, Tab, TabList, TabPanel, Tabs, Text, TextArea, xcss,
} from '@forge/react';
import { call, daysText, fmtDate, fmtWhen, Row, StateLozenge } from './shared';

const headStyle = xcss({ paddingBlock: 'space.100' });

function OpenForm({ boot, onOpened }) {
  const [ids, setIds] = useState('');
  const [type, setType] = useState(boot.requestTypes[0].id);
  const [regime, setRegime] = useState(boot.defaultRegime);
  const [received, setReceived] = useState((boot.issueCreated || new Date().toISOString()).slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const regimeOpts = boot.regimes.map((r) => ({ label: `${r.label} · ${r.days} days`, value: r.id }));
  const typeOpts = boot.requestTypes.map((t) => ({ label: t.label, value: t.id }));
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      onOpened(await call('openCase', { identifiers: ids.split(/[\r\n,;]+/), type, regimeId: regime, receivedAt: new Date(received).toISOString() }));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Stack space="space.200">
      <Text>Treat this issue as a data subject request. Thirty starts the legal clock, finds the person across every Jira project and keeps the issue open until the request is truly answered.</Text>
      <Stack space="space.050">
        <Label labelFor="ids">Who is asking? One identifier per line</Label>
        <TextArea id="ids" placeholder={'email address\nphone number\nfull name or customer ID'} defaultValue={ids} onChange={(e) => setIds(e.target.value)} resize="vertical" />
      </Stack>
      <Inline space="space.200" shouldWrap>
        <Stack space="space.050">
          <Label labelFor="type">Request</Label>
          <Select inputId="type" options={typeOpts} value={typeOpts.find((o) => o.value === type)} onChange={(o) => setType(o.value)} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="regime">Law</Label>
          <Select inputId="regime" options={regimeOpts} value={regimeOpts.find((o) => o.value === regime)} onChange={(o) => setRegime(o.value)} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="received">Received</Label>
          <DatePicker id="received" value={received} onChange={(v) => setReceived(v)} />
        </Stack>
      </Inline>
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      <Inline><Button appearance="primary" isLoading={busy} isDisabled={!ids.trim()} onClick={submit}>Start the clock</Button></Inline>
    </Stack>
  );
}

function Excerpt({ f }) {
  if (!f.excerpt) return <Text color="color.text.subtle">{f.verified ? 'Listed on the issue' : 'Found by search, location not readable'}</Text>;
  return <Text>{f.excerpt.before}<Code>{f.excerpt.match}</Code>{f.excerpt.after}</Text>;
}

function DecisionCell({ f, c, onDecide, busy }) {
  const d = c.decisions[f.id];
  const opts = c.decisionOptions.map((o) => ({ label: o.label, value: o.id }));
  const [pending, setPending] = useState(null);
  const needsReason = (id) => c.decisionOptions.find((o) => o.id === id)?.needsReason;
  const chosen = pending || d?.decision;
  const reasonOpts = c.reasons.map((r) => ({ label: r, value: r }));
  return (
    <Stack space="space.050">
      <Select
        appearance="subtle" spacing="compact" placeholder="Decide…" isDisabled={busy}
        options={opts} value={opts.find((o) => o.value === chosen) || null}
        onChange={(o) => (needsReason(o.value) ? setPending(o.value) : (setPending(null), onDecide([f.id], o.value)))}
      />
      {chosen && needsReason(chosen) ? (
        <Select
          spacing="compact" placeholder="Reason (required)" isDisabled={busy}
          options={reasonOpts} value={reasonOpts.find((o) => o.value === d?.reason) || null}
          onChange={(o) => { setPending(null); onDecide([f.id], chosen, o.value); }}
        />
      ) : null}
    </Stack>
  );
}

function Findings({ c, onDecide, busy }) {
  if (!c.sweptAt) {
    return <EmptyState header="No sweep yet" description="Run a sweep to find every issue, description and comment that mentions this person." />;
  }
  if (!c.findings.length) {
    return <EmptyState header="Nothing found" description="No issue in Jira mentions these identifiers. Record that in the response pack and close." />;
  }
  const undecided = c.findings.filter((f) => !c.decisions[f.id]).map((f) => f.id);
  const firstOpt = c.decisionOptions[0];
  const head = { cells: [
    { key: 'issue', content: 'Issue and place', width: 26 },
    { key: 'excerpt', content: 'What it says', width: 44 },
    { key: 'decision', content: 'Decision', width: 30 },
  ] };
  const rows = c.findings.map((f) => ({
    key: f.id,
    cells: [
      { key: 'issue', content: (
        <Stack space="space.050">
          <Link href={`/browse/${f.issueKey}`} openNewTab>{f.issueKey}</Link>
          <Text size="small" color="color.text.subtle">{f.issueSummary}</Text>
          <Text size="small" weight="medium">{f.where}</Text>
          <Inline space="space.050" shouldWrap>
            {f.verified ? <Lozenge appearance="success">verified</Lozenge> : <Lozenge appearance="moved">check by hand</Lozenge>}
            {f.internal ? <Lozenge>internal</Lozenge> : null}
          </Inline>
        </Stack>
      ) },
      { key: 'excerpt', content: <Excerpt f={f} /> },
      { key: 'decision', content: <DecisionCell f={f} c={c} onDecide={onDecide} busy={busy} /> },
    ],
  }));
  return (
    <Stack space="space.150">
      <Row>
        <Text>{c.stats.findings} findings in {c.stats.read} issues · swept {fmtWhen(c.sweptAt)}</Text>
        {undecided.length ? <Button spacing="compact" isDisabled={busy} onClick={() => onDecide(undecided, firstOpt.id)}>{`Mark ${undecided.length} undecided as “${firstOpt.label}”`}</Button> : null}
      </Row>
      {c.notes?.length ? <SectionMessage appearance="information"><Text>{c.notes.join(' · ')}</Text></SectionMessage> : null}
      <DynamicTable head={head} rows={rows} rowsPerPage={10} />
    </Stack>
  );
}

function Log({ c }) {
  const rows = c.log.map((l, i) => ({ key: String(i), cells: [
    { key: 'at', content: <Text size="small">{fmtWhen(l.at)}</Text> },
    { key: 'action', content: <Lozenge>{l.action}</Lozenge> },
    { key: 'detail', content: <Text size="small">{l.detail}</Text> },
  ] }));
  return <DynamicTable head={{ cells: [{ key: 'at', content: 'When' }, { key: 'action', content: 'What' }, { key: 'detail', content: 'Detail' }] }} rows={rows} rowsPerPage={15} />;
}

function Case({ c, setCase }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [idsDraft, setIdsDraft] = useState(null);
  const run = (name, payload) => async () => {
    setBusy(name); setError(null);
    try { setCase(await call(name, payload)); } catch (e) { setError(e.message); } finally { setBusy(null); }
  };
  const onDecide = (findingIds, decision, reason) => run('decide', { findingIds, decision, reason })();
  const k = c.clock;
  const ready = !c.blockers.length;
  return (
    <Stack space="space.200">
      <Box xcss={headStyle}>
        <Stack space="space.100">
          <Row>
            <StateLozenge clock={k} />
            <Heading size="medium">{daysText(k)}</Heading>
            <Text color="color.text.subtle">{`Due ${fmtDate(k.dueAt)} · ${k.regime.label}${c.extended ? ' · extended' : ''} · ${c.type}`}</Text>
          </Row>
          <ProgressBar value={k.elapsed} appearance={k.state === 'overdue' ? 'default' : 'default'} ariaLabel="Time used" />
          <Text size="small" color="color.text.subtlest">{`Received ${fmtDate(c.receivedAt)}. ${k.regime.basis}`}</Text>
        </Stack>
      </Box>
      {ready ? (
        <SectionMessage appearance="success" title="Ready to close"><Text>Every check passed. The issue can move to Done.</Text></SectionMessage>
      ) : (
        <SectionMessage appearance="warning" title="This issue cannot close yet">
          <List type="unordered">{c.blockers.map((b) => <ListItem key={b}><Text>{b}</Text></ListItem>)}</List>
        </SectionMessage>
      )}
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      <ButtonGroup label="Request actions">
        <Button appearance={c.sweptAt ? 'default' : 'primary'} isLoading={busy === 'sweep'} isDisabled={!!busy} onClick={run('sweep')}>{c.sweptAt ? 'Sweep again' : 'Run sweep'}</Button>
        <Button isLoading={busy === 'postPack'} isDisabled={!!busy || !c.sweptAt} onClick={run('postPack')}>Post response pack</Button>
        <Button isLoading={busy === 'approve'} isDisabled={!!busy || !c.packPostedAt} onClick={run('approve')}>Approve as second person</Button>
        {k.canExtend ? <Button appearance="subtle" isDisabled={!!busy} onClick={run('extend')}>{`Extend by ${k.regime.extensionDays} days`}</Button> : null}
      </ButtonGroup>
      <Tabs id="thirty-tabs">
        <TabList>
          <Tab>{`Findings (${c.findings.length})`}</Tab>
          <Tab>{`Identifiers (${c.identifiers.length})`}</Tab>
          <Tab>Audit log</Tab>
        </TabList>
        <TabPanel><Box xcss={headStyle}><Findings c={c} onDecide={onDecide} busy={!!busy} /></Box></TabPanel>
        <TabPanel>
          <Box xcss={headStyle}>
            <Stack space="space.100">
              <Label labelFor="edit-ids">One identifier per line</Label>
              <TextArea id="edit-ids" defaultValue={c.identifiers.join('\n')} onChange={(e) => setIdsDraft(e.target.value)} resize="vertical" />
              <Inline><Button isLoading={busy === 'openCase'} isDisabled={!!busy || idsDraft === null || !idsDraft.trim()} onClick={run('openCase', { identifiers: (idsDraft || '').split(/[\r\n,;]+/), type: c.type, regimeId: c.regimeId, receivedAt: c.receivedAt })}>Save identifiers</Button></Inline>
              {c.accounts?.length ? <Text size="small" color="color.text.subtle">{`Matched Jira accounts: ${c.accounts.map((a) => a.displayName).join(', ')}`}</Text> : null}
            </Stack>
          </Box>
        </TabPanel>
        <TabPanel><Box xcss={headStyle}><Log c={c} /></Box></TabPanel>
      </Tabs>
    </Stack>
  );
}

function App() {
  const [boot, setBoot] = useState(null);
  const [c, setCase] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    call('bootstrap').then((b) => { setBoot(b); setCase(b.case); }).catch((e) => setError(e.message));
  }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!boot) return <Inline alignInline="center"><Spinner label="Loading Thirty" /></Inline>;
  if (!boot.access.ok) {
    return (
      <SectionMessage appearance={boot.access.code === 'NOT_CONFIGURED' ? 'information' : 'warning'} title="Thirty">
        <Text>{boot.access.message}</Text>
      </SectionMessage>
    );
  }
  return c ? <Case c={c} setCase={setCase} /> : <OpenForm boot={boot} onOpened={setCase} />;
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
