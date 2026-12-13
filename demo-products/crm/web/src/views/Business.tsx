// "Your business": what the scout read on the website, laid out so the
// prospect can see where the CRM's look, products and AI answers came from,
// and what was an example we put in because the site did not say.

import { UNIT_LABEL } from '../../../src/shared/presets.ts';
import { Card, useUi } from '../App.tsx';
import { useSnap } from '../store.ts';
import { Badge, Button, Empty, money, SourceChip } from '../ui.tsx';

const POLICY_LABEL: Record<string, string> = {
  terms: 'Terms', privacy: 'Privacy', refunds: 'Refunds', cancellation: 'Cancellation', sla: 'Service levels', delivery: 'Delivery', payment: 'Payment',
  warranty: 'Warranty', complaints: 'Complaints', cookies: 'Cookies', accessibility: 'Accessibility', security: 'Security', modern_slavery: 'Modern slavery', other: 'Policy',
};

export function Business() {
  const snap = useSnap();
  const ui = useUi();
  const p = snap.ws.profile;
  const t = p.theme;
  const fromSite = Boolean(p.site);
  const colours: [string, string | null | undefined][] = [['Accent', snap.config.brand.accent ?? t?.accent], ['Header', snap.config.brand.primary ?? t?.primary], ['Background', t?.background]];
  const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);

  return (
    <>
      <div className="card agent-strip">
        <div className="grow">
          <b>{fromSite ? `We read ${p.pages_read.length} page${p.pages_read.length === 1 ? '' : 's'} of ${p.site} on ${new Date(p.scanned_at ?? snap.ws.issued).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.` : 'This demo was set up from our examples.'}</b>
          <div className="small muted">This is what the CRM and its AI know about {p.name}. Anything marked as an example is ours, not yours: change it in Settings.</div>
        </div>
        <Button kind="ghost" icon="spark" onClick={() => ui.openCopilot(`What do you know about ${p.name}'s products, prices and policies?`)}>Ask the AI</Button>
      </div>

      <div className="cols">
        <Card title="Identity">
          <dl className="kv">
            <dt>Name</dt><dd>{p.name}</dd>
            {p.tagline && <><dt>Tagline</dt><dd>{p.tagline}</dd></>}
            {p.description && <><dt>About</dt><dd>{p.description}</dd></>}
            {p.audience && <><dt>Sells to</dt><dd>{p.audience}</dd></>}
            <dt>Set up as</dt><dd>{presetName(snap.config.preset)}{p.industry_signals.length ? <span className="muted small"> · from words like {p.industry_signals.slice(0, 4).join(', ')}</span> : null}</dd>
            {p.tone && <><dt>Tone</dt><dd>{p.tone}</dd></>}
            {(p.town || p.address) && <><dt>Address</dt><dd>{p.address ?? p.town}</dd></>}
            {p.phone && <><dt>Phone</dt><dd>{p.phone}</dd></>}
            {p.email && <><dt>Email</dt><dd>{p.email}</dd></>}
            {p.company_number && <><dt>Company no.</dt><dd>{p.company_number}</dd></>}
            {p.tools_seen.length > 0 && <><dt>Tools seen</dt><dd className="row" style={{ gap: 6 }}>{p.tools_seen.map((x) => <Badge key={x}>{x}</Badge>)}</dd></>}
          </dl>
        </Card>
        <Card title="Look">
          <div className="stack">
            {p.logo ? <img src={p.logo} alt={`${p.name} logo`} style={{ maxHeight: 56, maxWidth: 220, objectFit: 'contain', alignSelf: 'start', background: t?.primary ?? undefined, padding: 8, borderRadius: 8 }} /> : <div className="small muted">No logo found: the sidebar shows your initials.</div>}
            <div className="swatches">
              {colours.filter(([, c]) => c).map(([label, c]) => <div className="swatch" key={label}><i style={{ background: c! }} />{label}<span className="num">{c}</span></div>)}
            </div>
            <div className="small">
              Headings: <b>{snap.config.brand.font_heading ?? t?.font_heading ?? 'our default'}</b>{t?.font_heading && !t.heading_google && !snap.config.brand.font_heading ? <span className="muted"> (shown in the nearest free font)</span> : null}
              {t?.font_body ? <> · Body: <b>{t.font_body}</b></> : null}
            </div>
            <Button small onClick={() => ui.go('setup')}>Adjust the branding</Button>
          </div>
        </Card>
      </div>

      <Card title="What you sell" action={<Button small kind="ghost" onClick={() => ui.go('setup')}>Edit products</Button>}>
        {snap.config.products.length === 0 ? <Empty>No products.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Product or service</th><th>Price</th><th className="hide-sm">Where it came from</th></tr></thead>
              <tbody>
                {snap.config.products.map((x) => (
                  <tr key={x.id} style={{ cursor: 'default' }}>
                    <td><div className="cell-main">{x.name}</div>{x.description && <div className="cell-sub">{x.description}</div>}</td>
                    <td className="num">{money(x.price)} <span className="muted small">{x.unit ? UNIT_LABEL[x.unit] : ''}</span></td>
                    <td className="hide-sm"><SourceChip source={x.source} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {safeUrl(p.pricing_url) && <div className="small muted" style={{ marginTop: 8 }}>Prices read from <a href={safeUrl(p.pricing_url)!} target="_blank" rel="noopener noreferrer">{p.pricing_url}</a></div>}
      </Card>

      <div className="cols">
        <Card title="Policies">
          {p.policies.length === 0 ? <div className="small muted">No policy pages found.</div> : (
            <div className="list">
              {p.policies.map((x, i) => (
                <div className="list-item" key={i}>
                  <div className="grow">
                    <div className="row"><b>{x.title}</b><Badge>{POLICY_LABEL[x.kind] ?? 'Policy'}</Badge></div>
                    {x.summary && <div className="small">{x.summary}</div>}
                    {safeUrl(x.url) && <a className="small" href={safeUrl(x.url)!} target="_blank" rel="noopener noreferrer">Read it on the website</a>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="small muted" style={{ marginTop: 8 }}>The AI quotes these when a {snap.config.terms.contact.toLowerCase()} asks about notice periods, payment or refunds, and says so when a policy does not cover it.</div>
        </Card>
        <Card title="Questions your customers ask">
          {p.faqs.length === 0 ? <div className="small muted">No FAQs found.</div> : (
            <div className="list">
              {p.faqs.slice(0, 8).map((f, i) => (
                <details className="list-item" key={i} style={{ display: 'block' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{f.q}</summary>
                  <div className="small" style={{ marginTop: 6 }}>{f.a}</div>
                </details>
              ))}
            </div>
          )}
        </Card>
      </div>

      {(p.notes.length > 0 || p.pages_read.length > 0) && (
        <Card title="How we got this">
          {p.notes.length > 0 && <ul className="small" style={{ margin: '0 0 10px', paddingLeft: 18 }}>{p.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
          {p.pages_read.length > 0 && <details className="small muted"><summary style={{ cursor: 'pointer' }}>Pages read ({p.pages_read.length})</summary><ul style={{ paddingLeft: 18 }}>{p.pages_read.map((u) => <li key={u}>{u}</li>)}</ul></details>}
          <div className="small muted">The scout reads a few public pages once, slowly, and respects robots.txt. It does not log in, fill forms or keep copies of pages.</div>
        </Card>
      )}
    </>
  );
}

function presetName(id: string): string {
  return ({ saas: 'Software (SaaS)', msp: 'IT services', recruitment: 'Recruitment', agency: 'Agency', services: 'Professional services' } as Record<string, string>)[id] ?? id;
}
