import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, Label, SectionMessage, Select, Spinner, Stack, Text, TextArea, Textfield, Toggle, xcss } from '@forge/react';
import { call } from './shared';

const page = xcss({ padding: 'space.300', maxWidth: '760px' });

function App() {
  const [data, setData] = useState(null);
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { call('adminLoad').then((d) => { setData(d); setS(d.settings); }).catch((e) => setMsg({ appearance: 'error', text: e.message })); }, []);
  if (!s) return msg ? <SectionMessage appearance="error"><Text>{msg.text}</Text></SectionMessage> : <Spinner label="Loading" />;

  const groupOpts = data.groups.map((g) => ({ label: g, value: g }));
  const setRegime = (id, field, value) => setS({ ...s, regimes: s.regimes.map((r) => (r.id === id ? { ...r, [field]: Number(value) || 0 } : r)) });
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      setS(await call('adminSave', s));
      setMsg({ appearance: 'success', text: 'Saved.' });
    } catch (e) { setMsg({ appearance: 'error', text: e.message }); } finally { setBusy(false); }
  };
  return (
    <Box xcss={page}>
      <Stack space="space.300">
        <Stack space="space.050">
          <Heading size="large">Thirty settings</Heading>
          <Text color="color.text.subtle">Sweeps read every project, so only the privacy team can run them. Deadlines and reasons come from here, not from code.</Text>
        </Stack>
        {!s.privacyGroup ? <SectionMessage appearance="information" title="One step to finish setup"><Text>Choose the group whose members handle data requests. Until then the Thirty panel stays locked.</Text></SectionMessage> : null}
        <Stack space="space.050">
          <Label labelFor="group">Privacy team group</Label>
          <Select inputId="group" options={groupOpts} value={groupOpts.find((o) => o.value === s.privacyGroup) || null} onChange={(o) => setS({ ...s, privacyGroup: o.value })} />
        </Stack>
        <Inline space="space.100" alignBlock="center">
          <Toggle id="second" isChecked={s.requireSecondApprover} onChange={() => setS({ ...s, requireSecondApprover: !s.requireSecondApprover })} />
          <Label labelFor="second">Require a second person to approve before closing</Label>
        </Inline>
        <Stack space="space.150">
          <Heading size="small">Deadlines</Heading>
          {s.regimes.map((r) => (
            <Inline key={r.id} space="space.150" alignBlock="end" shouldWrap>
              <Box xcss={xcss({ minWidth: '220px' })}><Text weight="medium">{r.label}</Text></Box>
              <Stack space="space.050"><Label labelFor={`${r.id}-d`}>Days</Label><Textfield id={`${r.id}-d`} type="number" defaultValue={String(r.days)} onChange={(e) => setRegime(r.id, 'days', e.target.value)} /></Stack>
              <Stack space="space.050"><Label labelFor={`${r.id}-x`}>Extension days</Label><Textfield id={`${r.id}-x`} type="number" defaultValue={String(r.extensionDays)} onChange={(e) => setRegime(r.id, 'extensionDays', e.target.value)} /></Stack>
            </Inline>
          ))}
          <Stack space="space.050"><Label labelFor="soon">Flag as due soon within (days)</Label><Textfield id="soon" type="number" defaultValue={String(s.dueSoonDays)} onChange={(e) => setS({ ...s, dueSoonDays: Number(e.target.value) || 0 })} /></Stack>
        </Stack>
        <Stack space="space.050">
          <Label labelFor="reasons">Reasons for withholding or retaining (one per line)</Label>
          <TextArea id="reasons" defaultValue={s.reasons.join('\n')} onChange={(e) => setS({ ...s, reasons: e.target.value.split(/\r?\n/) })} />
        </Stack>
        <Stack space="space.050">
          <Label labelFor="max">Most issues one sweep reads</Label>
          <Textfield id="max" type="number" defaultValue={String(s.sweep.maxIssues)} onChange={(e) => setS({ ...s, sweep: { ...s.sweep, maxIssues: Number(e.target.value) || 1 } })} />
        </Stack>
        {msg ? <SectionMessage appearance={msg.appearance}><Text>{msg.text}</Text></SectionMessage> : null}
        <Inline><Button appearance="primary" isLoading={busy} onClick={() => save().then(() => setS((cur) => ({ ...cur, reasons: cur.reasons.filter(Boolean) })))}>Save settings</Button></Inline>
      </Stack>
    </Box>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
