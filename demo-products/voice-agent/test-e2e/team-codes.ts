// Codes from the team, as the site's portal issues them. The walkthroughs run
// the server with the team's side open (as on a laptop), so no sign-in is
// needed; the site login itself is covered by test/team-login.test.ts.

export interface Issued {
  key: string;
  links: Record<string, string>;
  email: { subject: string; body: string; mailto: string };
  crm_building: boolean;
  record: { id: string; kind: string; products: string[] };
}

export async function issueCode(base: string, body: Record<string, unknown>): Promise<Issued> {
  const res = await fetch(`${base}/demo/api/admin/keys`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify(body) });
  const data = (await res.json()) as Issued & { error?: string };
  if (res.status !== 201 || !/^DEMO-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(data.key)) throw new Error(`no code issued: ${res.status} ${data.error ?? ''}`);
  return data;
}

/** The codes list, as the portal's Demos view reads it. */
export async function listCodes(base: string): Promise<Array<Record<string, any>>> {
  const res = await fetch(`${base}/demo/api/admin/keys`, { headers: { origin: base } });
  if (!res.ok) throw new Error(`codes list: ${res.status}`);
  return ((await res.json()) as { keys: Array<Record<string, any>> }).keys;
}
