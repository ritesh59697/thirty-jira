import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, Code, DatePicker, DynamicTable, EmptyState, Heading, Inline, Label, Link,
  Lozenge, ProgressBar, SectionMessage, Select, Spinner, Stack, Tab, TabList, TabPanel, Tabs, Text, TextArea, xcss,
} from '@forge/react';
import { call, cap, daysText, fmtDate, fmtWhen, Row, StateLozenge, StepList } from './shared';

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
      <Text color="color.text.subtle">Start a data request on this issue. Thirty sets the legal deadline, finds the person in every project and keeps the issue open until the request is answered.</Text>
      <Stack space="space.050">
        <Label labelFor="ids">Who is asking? Email, phone, name or customer ID, one per line</Label>
        <TextArea id="ids" minimumRows={4} placeholder={'jane@example.com\n+44 7700 900000\nJane Doe'} defaultValue={ids} onChange={(e) => setIds(e.target.value)} resize="vertical" />
      </Stack>
      <Inline space="space.200" shouldWrap>
        <Stack space="space.050">
          <Label labelFor="type">Request type</Label>
          <Select inputId="type" options={typeOpts} value={typeOpts.find((o) => o.value === type)} onChange={(o) => setType(o.value)} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="regime">Law</Label>
          <Select inputId="regime" options={regimeOpts} value={regimeOpts.find((o) => o.value === regime)} onChange={(o) => setRegime(o.value)} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="received">Received on</Label>
          <DatePicker id="received" value={received} onChange={(v) => setReceived(v)} />
        </Stack>
      </Inline>
      {error ? <SectionMessage appearance="error" title="Could not start the request"><Text>{error}</Text></SectionMessage> : null}
      <Inline><Button appearance="primary" isLoading={busy} isDisabled={!ids.trim()} onClick={submit}>Start the request</Button></Inline>
    </Stack>
  );
}

function Excerpt({ f }) {
  if (!f.excerpt) return <Text color="color.text.subtle">{f.verified ? 'Listed on the issue' : 'Found by Jira search; open the issue to check where'}</Text>;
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
    return <EmptyState header="Not searched yet" description="Thirty will look through every project for this person, including descriptions and comments." />;
  }
  if (!c.findings.length) {
    return <EmptyState header="Nothing found" description="No issue in Jira mentions this person. Post the response pack to record that." />;
  }
  const undecided = c.findings.filter((f) => !c.decisions[f.id]).map((f) => f.id);
  const firstOpt = c.decisionOptions[0];
  const head = { cells: [
    { key: 'issue', content: 'Where', width: 28 },
    { key: 'excerpt', content: 'What it says', width: 42 },
    { key: 'decision', content: 'Decision', width: 30 },
  ] };
  const rows = c.findings.map((f) => ({
    key: f.id,
    cells: [
      { key: 'issue', content: (
        <Stack space="space.025">
          <Inline space="space.075" alignBlock="center" shouldWrap>
            <Link href={`/browse/${f.issueKey}`} openNewTab>{f.issueKey}</Link>
            <Text size="small" color="color.text.subtle">{f.where}</Text>
          </Inline>
          <Text size="small" color="color.text.subtlest">{f.issueSummary}</Text>
          {!f.verified || f.internal ? (
            <Inline space="space.050" shouldWrap>
              {f.verified ? null : <Lozenge appearance="moved">Check by hand</Lozenge>}
              {f.internal ? <Lozenge>Internal</Lozenge> : null}
            </Inline>
          ) : null}
        </Stack>
      ) },
      { key: 'excerpt', content: <Excerpt f={f} /> },
      { key: 'decision', content: <DecisionCell f={f} c={c} onDecide={onDecide} busy={busy} /> },
    ],
  }));
  return (
    <Stack space="space.150">
      <Row>
        <Text color="color.text.subtle">{`${c.stats.findings} findings in ${c.stats.read} issues · searched ${fmtWhen(c.sweptAt)}`}</Text>
        {undecided.length ? <Button spacing="compact" isDisabled={busy} onClick={() => onDecide(undecided, firstOpt.id)}>{`Set the other ${undecided.length} to “${firstOpt.label}”`}</Button> : null}
      </Row>
      {c.notes?.length ? <SectionMessage appearance="information"><Text>{c.notes.join(' · ')}</Text></SectionMessage> : null}
      <DynamicTable head={head} rows={rows} rowsPerPage={10} />
    </Stack>
  );
}

function Log({ c }) {
  const rows = c.log.map((l, i) => ({ key: String(i), cells: [
    { key: 'at', content: <Text size="small">{fmtWhen(l.at)}</Text> },
    { key: 'action', content: <Lozenge>{cap(l.action)}</Lozenge> },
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
  const closed = k.state === 'closed';
  const next = c.steps.find((st) => !st.done);
  const ACTIONS = {
    sweep: { name: 'sweep', label: c.sweptAt ? 'Search again' : 'Find the person in Jira' },
    pack: { name: 'postPack', label: c.packPostedAt ? 'Post the pack again' : 'Post response pack' },
    approve: { name: 'approve', label: 'Approve as second person' },
  };
  const primary = !closed && next ? ACTIONS[next.id] : null;
  const secondary = closed ? [] : [
    c.sweptAt && primary?.name !== 'sweep' ? ACTIONS.sweep : null,
    c.sweptAt && next?.id === 'decide' ? ACTIONS.pack : null,
  ].filter(Boolean);
  return (
    <Stack space="space.250">
      <Box xcss={headStyle}>
        <Stack space="space.100">
          <Row>
            {closed ? null : <StateLozenge clock={k} />}
            <Heading size="medium">{closed ? `Closed${c.closedAt ? ` on ${fmtDate(c.closedAt)}` : ''}` : daysText(k)}</Heading>
          </Row>
          <Text color="color.text.subtle">{`${cap(c.type)} request · ${k.regime.label} · received ${fmtDate(c.receivedAt)} · due ${fmtDate(k.dueAt)}${c.extended ? ' (extended)' : ''}`}</Text>
          {closed ? null : <ProgressBar value={k.elapsed} appearance={k.state === 'on_track' ? 'success' : 'default'} ariaLabel="Share of the legal deadline used" />}
        </Stack>
      </Box>
      {closed ? (
        <SectionMessage appearance="success" title="Answered and closed">
          <Text>{`The response pack was posted${c.packPostedAt ? ` on ${fmtDate(c.packPostedAt)}` : ''} and the issue moved to Done. The History tab keeps the full record.`}</Text>
        </SectionMessage>
      ) : (
        <Stack space="space.150">
          <Heading size="xsmall">{next ? 'Steps to close' : 'Ready to close'}</Heading>
          {next ? null : <SectionMessage appearance="success"><Text>Every step is done. Move the issue to Done.</Text></SectionMessage>}
          <StepList steps={c.steps} />
        </Stack>
      )}
      {error ? <SectionMessage appearance="error" title="That did not work"><Text>{error}</Text></SectionMessage> : null}
      {closed ? null : (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          {primary ? <Button appearance="primary" isLoading={busy === primary.name} isDisabled={!!busy} onClick={run(primary.name)}>{primary.label}</Button> : null}
          {next?.id === 'decide' ? <Text color="color.text.subtle">Choose a decision for each finding below.</Text> : null}
          {secondary.map((a) => <Button key={a.name} isLoading={busy === a.name} isDisabled={!!busy} onClick={run(a.name)}>{a.label}</Button>)}
          {k.canExtend ? <Button appearance="subtle" isDisabled={!!busy} onClick={run('extend')}>{`Extend deadline by ${k.regime.extensionDays} days`}</Button> : null}
        </Inline>
      )}
      <Tabs id="thirty-tabs">
        <TabList>
          <Tab>{`Findings (${c.findings.length})`}</Tab>
          <Tab>{`Identifiers (${c.identifiers.length})`}</Tab>
          <Tab>History</Tab>
        </TabList>
        <TabPanel><Box xcss={headStyle}><Findings c={c} onDecide={onDecide} busy={!!busy || closed} /></Box></TabPanel>
        <TabPanel>
          <Box xcss={headStyle}>
            <Stack space="space.100">
              <Label labelFor="edit-ids">One identifier per line</Label>
              <TextArea id="edit-ids" minimumRows={4} defaultValue={c.identifiers.join('\n')} onChange={(e) => setIdsDraft(e.target.value)} resize="vertical" />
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
