import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, DynamicTable, Heading, Inline, Label, SectionMessage, Select, Spinner, Stack, Text, TextArea, Textfield, Toggle, xcss } from '@forge/react';
import { call } from './shared';

const page = xcss({ paddingBlock: 'space.200', maxWidth: '760px' });
const narrow = xcss({ width: '96px' });

function Section({ title, hint, children }) {
  return (
    <Stack space="space.150">
      <Stack space="space.050">
        <Heading size="small">{title}</Heading>
        {hint ? <Text color="color.text.subtle">{hint}</Text> : null}
      </Stack>
      {children}
    </Stack>
  );
}

function NumberField({ id, label, value, onChange }) {
  return (
    <Box xcss={narrow}>
      <Textfield id={id} aria-label={label} type="number" isCompact defaultValue={String(value)} onChange={(e) => onChange(e.target.value)} />
    </Box>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { call('adminLoad').then((d) => { setData(d); setS(d.settings); }).catch((e) => setMsg({ appearance: 'error', title: 'Could not load settings', text: e.message })); }, []);
  if (!s) {
    return msg
      ? <SectionMessage appearance="error" title={msg.title}><Text>{msg.text}</Text></SectionMessage>
      : <Inline alignInline="center"><Spinner label="Loading settings" /></Inline>;
  }

  const groupOpts = data.groups.map((g) => ({ label: g, value: g }));
  const setRegime = (id, field, value) => setS({ ...s, regimes: s.regimes.map((r) => (r.id === id ? { ...r, [field]: Number(value) || 0 } : r)) });
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const saved = await call('adminSave', { ...s, reasons: s.reasons.map((r) => r.trim()).filter(Boolean) });
      setS(saved);
      setMsg({ appearance: 'success', title: 'Settings saved', text: 'New deadlines apply to every open request straight away.' });
    } catch (e) { setMsg({ appearance: 'error', title: 'Settings not saved', text: e.message }); } finally { setBusy(false); }
  };
  const deadlineRows = s.regimes.map((r) => ({
    key: r.id,
    cells: [
      { key: 'law', content: <Text weight="medium">{r.label}</Text> },
      { key: 'days', content: <NumberField id={`${r.id}-d`} label={`${r.label}: days to answer`} value={r.days} onChange={(v) => setRegime(r.id, 'days', v)} /> },
      { key: 'ext', content: <NumberField id={`${r.id}-x`} label={`${r.label}: extra days if extended`} value={r.extensionDays} onChange={(v) => setRegime(r.id, 'extensionDays', v)} /> },
    ],
  }));
  return (
    <Box xcss={page}>
      <Stack space="space.400">
        <Text color="color.text.subtle">Decide who handles data requests and how long they have. Changes apply to every request.</Text>
        {!s.privacyGroup ? <SectionMessage appearance="information" title="One step to finish setup"><Text>Choose the group that handles data requests. Until then the Thirty panel stays locked.</Text></SectionMessage> : null}

        <Section title="Who can use Thirty" hint="A search reads every project, so only this group can start requests, search and decide.">
          <Stack space="space.050">
            <Label labelFor="group">Privacy team group</Label>
            <Select inputId="group" options={groupOpts} value={groupOpts.find((o) => o.value === s.privacyGroup) || null} onChange={(o) => setS({ ...s, privacyGroup: o.value })} />
          </Stack>
          <Inline space="space.100" alignBlock="center">
            <Toggle id="second" isChecked={s.requireSecondApprover} onChange={() => setS({ ...s, requireSecondApprover: !s.requireSecondApprover })} />
            <Label labelFor="second">A second person must approve the response before the issue can close</Label>
          </Inline>
        </Section>

        <Section title="Deadlines" hint="Days are counted from the date the request was received.">
          <DynamicTable
            head={{ cells: [{ key: 'law', content: 'Law' }, { key: 'days', content: 'Days to answer' }, { key: 'ext', content: 'Extra days if extended' }] }}
            rows={deadlineRows}
          />
          <Inline space="space.150" alignBlock="center">
            <NumberField id="soon" label="Due soon threshold in days" value={s.dueSoonDays} onChange={(v) => setS({ ...s, dueSoonDays: Number(v) || 0 })} />
            <Label labelFor="soon">Mark a request as due soon this many days before its deadline</Label>
          </Inline>
        </Section>

        <Section title="Reasons for withholding" hint="People pick one of these whenever they withhold or retain something. One reason per line.">
          <TextArea id="reasons" aria-label="Reasons for withholding, one per line" minimumRows={5} defaultValue={s.reasons.join('\n')} onChange={(e) => setS({ ...s, reasons: e.target.value.split(/\r?\n/) })} />
        </Section>

        <Section title="Search limit" hint="The most issues one search reads. Raise it for large sites; searches take longer.">
          <NumberField id="max" label="Most issues one search reads" value={s.sweep.maxIssues} onChange={(v) => setS({ ...s, sweep: { ...s.sweep, maxIssues: Number(v) || 1 } })} />
        </Section>

        {msg ? <SectionMessage appearance={msg.appearance} title={msg.title}><Text>{msg.text}</Text></SectionMessage> : null}
        <Inline><Button appearance="primary" isLoading={busy} onClick={save}>Save settings</Button></Inline>
      </Stack>
    </Box>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
