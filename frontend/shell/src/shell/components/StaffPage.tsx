import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { ApiError, getJson, sendJson } from '@smartcity/design/src/api';
import { Button, Callout, Chip, Dropdown, Field, Note, Page, Table, inputClass } from '@smartcity/design/src/ui';
import { ALL_ROLES } from '@modules/access';
import type { UserRole } from '@/types';

/** One row of GET /api/v1/staff. The API sends numbers masked; the full number never reaches the page. */
interface StaffAccount {
  id: number;
  name: string;
  maskedPhone: string;
  role: UserRole;
  roleLabel: string;
  addedBy: string;
  active: boolean;
  isYou: boolean;
  createdAtUtc: string;
}

const STAFF_ROLES: UserRole[] = ['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER', 'POWER_OFFICIAL', 'TRAFFIC_OFFICIAL'];
const roleLabel = (role: UserRole): string => ALL_ROLES.find((r) => r.role === role)?.label ?? role;

const errorText = (err: unknown): string => (err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong.');

/**
 * The City Executive's staff list: which phone numbers may sign in as which staff role. Residents and
 * businesses sign themselves up and never appear here. The API checks the executive's session on every
 * call; this page only shows what it allows.
 */
export function StaffPage(): React.ReactElement {
  const [rows, setRows] = useState<StaffAccount[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('WASTE_OFFICIAL');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'good' | 'act'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await getJson<StaffAccount[]>('/api/v1/staff'));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorText(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const row = await sendJson<StaffAccount>('POST', '/api/v1/staff', { phone, role, name });
      setMessage({ tone: 'good', text: `${row.maskedPhone} can now sign in as ${row.roleLabel}.` });
      setPhone('');
      setName('');
      await load();
    } catch (err) {
      setMessage({ tone: 'act', text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const setActive = async (row: StaffAccount, active: boolean): Promise<void> => {
    setBusy(true);
    setMessage(null);
    try {
      await sendJson<StaffAccount>('PATCH', `/api/v1/staff/${row.id}`, { active });
      setMessage({
        tone: 'good',
        text: active
          ? `${row.maskedPhone} can sign in as ${row.roleLabel} again.`
          : `${row.maskedPhone} can no longer sign in as ${row.roleLabel}. Any open session has ended.`,
      });
      await load();
    } catch (err) {
      setMessage({ tone: 'act', text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title="Staff sign-ins"
      sub="Only the numbers on this list can sign in as city staff, each for the role you give it. Residents and businesses sign themselves up."
    >
      <form onSubmit={(e) => void add(e)} className="flex flex-col gap-4 rounded-card border border-line p-5 sm:p-6">
        <h2 className="text-base font-semibold">Add a staff member</h2>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <Field label="Name">
            <input className={inputClass} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Who this is" />
          </Field>
          <Field label="Mobile number">
            <input
              className={inputClass}
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="024 000 0000"
              required
            />
          </Field>
          <Field label="Role">
            <Dropdown<UserRole>
              label="Role"
              value={role}
              onChange={setRole}
              options={STAFF_ROLES.map((r) => ({ value: r, label: roleLabel(r) }))}
            />
          </Field>
          <Button type="submit" disabled={busy || phone.trim().length < 9}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add
          </Button>
        </div>
        <Note>They sign in with a code sent by SMS to that number. Adding a City Executive gives them this page too.</Note>
        {message ? (
          <Callout tone={message.tone}>
            <span role="status">{message.text}</span>
          </Callout>
        ) : null}
      </form>

      {loadError ? (
        <Callout tone="act">
          <span role="alert">{loadError}</span>
        </Callout>
      ) : null}

      {rows ? (
        <Table head={['Name', 'Number', 'Role', 'Added by', 'Status', '']} widths={[22, 16, 22, 14, 12, 14]} caption="Staff who may sign in">
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                {row.name || 'No name given'}
                {row.isYou ? <span className="ml-2 text-xs text-muted">(you)</span> : null}
              </td>
              <td className="font-mono">{row.maskedPhone}</td>
              <td>{row.roleLabel}</td>
              <td className="font-mono text-muted">{row.addedBy === 'bootstrap' ? 'Server setup' : row.addedBy}</td>
              <td>{row.active ? <Chip tone="good">Can sign in</Chip> : <Chip tone="neutral">Switched off</Chip>}</td>
              <td>
                {row.isYou ? null : row.active ? (
                  <Button variant="secondary" className="h-9 px-3 text-[13px]" disabled={busy} onClick={() => void setActive(row, false)}>
                    Switch off
                  </Button>
                ) : (
                  <Button variant="secondary" className="h-9 px-3 text-[13px]" disabled={busy} onClick={() => void setActive(row, true)}>
                    Allow again
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      ) : loadError ? null : (
        <Note>Loading the staff list</Note>
      )}
    </Page>
  );
}
