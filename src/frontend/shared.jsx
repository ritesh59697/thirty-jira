import React from 'react';
import { invoke } from '@forge/bridge';
import { Box, Inline, Lozenge, Stack, Text, xcss } from '@forge/react';

export async function call(name, payload) {
  const res = await invoke(name, payload || {});
  if (!res?.ok) throw Object.assign(new Error(res?.error || 'Something went wrong.'), { code: res?.code });
  return res.data;
}

export const STATE = {
  on_track: { label: 'On track', appearance: 'success' },
  due_soon: { label: 'Due soon', appearance: 'moved' },
  overdue: { label: 'Overdue', appearance: 'removed' },
  closed: { label: 'Closed', appearance: 'default' },
};

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtWhen = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export function daysText(clock) {
  if (clock.state === 'closed') return 'Closed';
  if (clock.daysLeft < 0) return `${-clock.daysLeft} day${clock.daysLeft === -1 ? '' : 's'} overdue`;
  if (clock.daysLeft === 0) return 'Due today';
  return `${clock.daysLeft} day${clock.daysLeft === 1 ? '' : 's'} left`;
}

export function StateLozenge({ clock }) {
  const s = STATE[clock.state];
  return <Lozenge appearance={s.appearance} isBold={clock.state === 'overdue'}>{s.label}</Lozenge>;
}

const statStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderRadius: 'border.radius.200',
  padding: 'space.150',
  minWidth: '120px',
});

export function Stat({ label, value, hint }) {
  return (
    <Box xcss={statStyle}>
      <Stack space="space.050">
        <Text size="small" color="color.text.subtle">{label}</Text>
        <Text size="large" weight="semibold">{String(value)}</Text>
        {hint ? <Text size="small" color="color.text.subtlest">{hint}</Text> : null}
      </Stack>
    </Box>
  );
}

export function Row({ children, space = 'space.100' }) {
  return <Inline space={space} alignBlock="center" shouldWrap>{children}</Inline>;
}
