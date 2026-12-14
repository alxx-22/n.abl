// "Your business": everything the scout read on the website, and where each
// piece went in the CRM: the look, the products and prices, the policies the
// AI quotes, the FAQs in the help centre and the tone of every draft. Anything
// we filled in because the site did not say is marked as an example.

import { signalWords } from '../../../src/shared/compile.ts';
import { PRESETS, UNIT_LABEL } from '../../../src/shared/presets.ts';
import { siteMode } from '../../../src/shared/theme.ts';
import type { PolicyKind } from '../../../src/shared/types.ts';
import { useUi } from '../context.ts';
import { dayLabel, money, plural } from '../format.ts';
import { useSnap } from '../store.ts';
import { Badge, Button, Card, Empty, Icon, PageHead, SourceChip } from '../ui/kit.tsx';

export const POLICY_LABEL: Record<PolicyKind, string> = {
  terms: 'Terms', privacy: 'Privacy', refunds: 'Refunds', cancellation: 'Cancellation', sla: 'Service levels', delivery: 'Delivery', payment: 'Payment',
  warranty: 'Warranty', complaints: 'Complaints', cookies: 'Cookies', accessibility: 'Accessibility', security: 'Security', modern_slavery: 'Modern slavery', other: 'Policy',
};

/** Only web links are shown as links: the scout's output is data, not trusted markup. */
/** Only web links, and none to the reserved .example names the invented sample uses: they lead nowhere. */
const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) && !/^https?:\/\/[^/]*\.example(?:[:/]|$)/i.test(u) ? u : null);

export function Business() {
  const snap = useSnap();
  const ui = useUi();
  const p = snap.ws.profile;
  const t = p.theme;
  const fromSite = Boolean(p.site);
  const site = safeUrl(p.url) ?? safeUrl(p.site ? `https://${p.site}` : null);
  const mode = siteMode(t);
  const colours = [
    ['Accent', snap.config.brand.accent ?? t?.accent],
    ['Header', snap.config.brand.primary ?? t?.primary],
    ['Page', t?.background],
    ...(t?.palette ?? []).slice(0, 5).map((c, i) => [`Brand ${i + 1}`, c]),
  ].filter((x): x is [string, string] => Boolean(x[1]));
  const products = snap.config.products;
  const fromWeb = products.filter((x) => x.source === 'website').length;
  const articles = snap.data.articles.filter((a) => a.source === 'website').length;

  const used = [
    { icon: 'palette', title: 'The look', text: `${mode === 'dark' ? 'Dark' : 'Light'}, as your site is, in your colours${t?.font_heading ? ` and ${t.font_heading}` : ''}.`, href: '#/settings/branding' },
    { icon: 'products', title: plural(products.length, 'product', 'products'), text: fromWeb ? `${fromWeb} with prices from your website.` : 'Examples: your site gave no prices we could read.', href: '#/products' },
    { icon: 'shield', title: plural(p.policies.length, 'policy', 'policies'), text: 'Quoted in AI replies, shown beside matching inbox messages.', href: '#/inbox' },
    { icon: 'knowledge', title: plural(articles, 'help article', 'help articles'), text: 'Made from your FAQs and policy pages.', href: '#/knowledge' },
    { icon: 'wand', title: 'Your voice', text: p.tone ? `Drafts are written ${p.tone}.` : 'Drafts follow a plain, friendly tone.', href: '#/settings/ai' },
  ];

  return (
    <div className="page-inner">
      <PageHead title="Your business" lede={`What the CRM and its AI know about ${p.name}, and where each part is used. Anything marked as an example is ours, not yours: change it in Settings.`} actions={<>
        <Button kind="ai" icon="spark" onClick={() => ui.copilot(`What do you know about ${p.name}: what we sell, our prices and our policies?`)}>Ask the AI</Button>
        <Button icon="palette" onClick={() => { location.hash = '#/settings/branding'; }}>Adjust branding</Button>
      </>} />

      <Card>
        <div className="row wrap" style={{ gap: 18, alignItems: 'center' }}>
          <div style={{ padding: 12, borderRadius: 14, background: t?.primary ?? 'var(--glass-soft)', border: '1px solid var(--line)', minWidth: 72, display: 'grid', placeItems: 'center' }}>
            {p.logo ? <img src={p.logo} alt={`${p.name} logo`} style={{ maxHeight: 48, maxWidth: 200, objectFit: 'contain' }} /> : <b style={{ fontSize: 22 }}>{p.name.slice(0, 2).toUpperCase()}</b>}
          </div>
          <div className="grow" style={{ minWidth: 240 }}>
            <h2 style={{ fontSize: 22, margin: 0 }}>{p.name}</h2>
            {p.tagline && <p className="muted" style={{ marginTop: 2 }}>{p.tagline}</p>}
            <p className="small faint mt-4">
              {fromSite ? <>Read from {site ? <a href={site} target="_blank" rel="noreferrer">{p.site}</a> : p.site} on {dayLabel((p.scanned_at ?? snap.ws.issued).slice(0, 10))}: {plural(p.pages_read.length, 'page', 'pages')}.</> : 'Set up from our examples: no website was read.'}
            </p>
          </div>
        </div>
        <div className="mt-16" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          {used.map((u) => (
            <a key={u.title} href={u.href} className="inset" style={{ color: 'inherit', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="row" style={{ gap: 8 }}><Icon name={u.icon} size={15} /><b className="small">{u.title}</b></span>
              <span className="xsmall muted">{u.text}</span>
            </a>
          ))}
        </div>
      </Card>

      <div className="grid g-2 mt-16">
        <Card title="Who you are" icon="business">
          <dl className="props" style={{ display: 'grid', gridTemplateColumns: '130px minmax(0, 1fr)', gap: '8px 12px', margin: 0 }}>
            {p.description && <><dt className="small faint">About</dt><dd className="small" style={{ margin: 0 }}>{p.description}</dd></>}
            {p.audience && <><dt className="small faint">Sells to</dt><dd className="small" style={{ margin: 0 }}>{p.audience}</dd></>}
            <dt className="small faint">Set up as</dt><dd className="small" style={{ margin: 0 }}>{PRESETS[snap.config.preset]?.label ?? snap.config.preset}{p.industry_signals.length ? <span className="faint"> · from words like {signalWords(p.industry_signals).slice(0, 4).join(', ')}</span> : null}</dd>
            {p.tone && <><dt className="small faint">How you write</dt><dd className="small" style={{ margin: 0 }}>{p.tone}</dd></>}
            {(p.address || p.town) && <><dt className="small faint">Address</dt><dd className="small" style={{ margin: 0 }}>{p.address ?? p.town}</dd></>}
            {p.phone && <><dt className="small faint">Phone</dt><dd className="small" style={{ margin: 0 }}>{p.phone}</dd></>}
            {p.email && <><dt className="small faint">Email</dt><dd className="small" style={{ margin: 0 }}>{p.email}</dd></>}
            {p.company_number && <><dt className="small faint">Company number</dt><dd className="small num" style={{ margin: 0 }}>{p.company_number}</dd></>}
            {p.socials.length > 0 && <><dt className="small faint">Social</dt><dd className="small row wrap" style={{ margin: 0, gap: 8 }}>{p.socials.map((s) => safeUrl(s.url) ? <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.kind}</a> : null)}</dd></>}
            {p.tools_seen.length > 0 && <><dt className="small faint">Tools on your site</dt><dd className="row wrap" style={{ margin: 0, gap: 6 }}>{p.tools_seen.map((x) => <Badge key={x} tone="line">{x}</Badge>)}</dd></>}
          </dl>
          {p.tools_seen.length > 0 && <p className="xsmall faint mt-12">These show up as connectable in <a href="#/settings/integrations">Settings › Integrations</a>.</p>}
        </Card>

        <Card title="Your look" icon="palette" actions={<Button small onClick={() => { location.hash = '#/settings/branding'; }}>Change</Button>}>
          <div className="col" style={{ gap: 14 }}>
            <div className="row wrap" style={{ gap: 12 }}>
              {colours.map(([label, c]) => (
                <div key={label} className="col" style={{ gap: 4, alignItems: 'center', width: 64 }}>
                  <span className="swatch" style={{ background: c, width: 40, height: 40 }} />
                  <span className="xsmall">{label}</span>
                  <span className="xsmall faint num">{c}</span>
                </div>
              ))}
              {!colours.length && <p className="small faint">No colours read: the CRM uses its own calm blue.</p>}
            </div>
            <div className="small">
              <div>Headings: <b>{snap.config.brand.font_heading ?? t?.font_heading ?? 'our default'}</b>{t?.font_heading && !t.heading_google && !snap.config.brand.font_heading ? <span className="faint"> (shown in the nearest free font)</span> : null}</div>
              {t?.font_body && <div>Body text: <b>{t.font_body}</b></div>}
              <div className="faint mt-4">Your site is {mode}, so the CRM is {snap.config.brand.theme === 'site' ? mode : `set to ${snap.config.brand.theme}`}.</div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-16" title="What you sell" icon="products" sub={safeUrl(p.pricing_url) ? <a href={p.pricing_url!} target="_blank" rel="noreferrer">Prices read from your pricing page <Icon name="external" size={11} /></a> : undefined} actions={<Button small onClick={() => { location.hash = '#/products'; }}>Products</Button>} flush>
        {p.offering.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Product or service</th><th>Category</th><th>Price as written</th><th className="right">In the CRM</th><th>Where from</th></tr></thead>
            <tbody>{p.offering.map((o) => {
              const inCrm = products.find((x) => x.name === o.name);
              return (
                <tr key={o.name}>
                  <td className="primary-cell">{o.name}{o.description && <span className="sub ellipsis" style={{ maxWidth: 380 }}>{o.description}</span>}</td>
                  <td className="small">{o.category ?? '—'}</td>
                  <td className="small">{o.price_text ?? <span className="faint">Not on the site</span>}</td>
                  <td className="right small num">{inCrm ? `${money(inCrm.price)}${inCrm.unit ? ` ${UNIT_LABEL[inCrm.unit]}` : ''}` : '—'}</td>
                  <td className="row" style={{ gap: 6 }}><SourceChip source={o.source} />{safeUrl(o.url) && <a href={o.url!} target="_blank" rel="noreferrer" title="Open the page"><Icon name="external" size={12} /></a>}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty icon="products" title="No products read">The products in the CRM are examples for your kind of business. Change them in Products.</Empty>}
      </Card>

      <div className="grid g-2 mt-16">
        <Card title="Your policies" icon="shield" sub="The AI quotes these, and the inbox shows the right one beside each message">
          {p.policies.length ? p.policies.map((x) => (
            <div key={`${x.kind}${x.title}`} className="list-item" style={{ alignItems: 'flex-start' }}>
              <Badge tone="info">{POLICY_LABEL[x.kind]}</Badge>
              <div className="grow" style={{ minWidth: 0 }}>
                <b className="small">{safeUrl(x.url) ? <a href={x.url!} target="_blank" rel="noreferrer">{x.title} <Icon name="external" size={11} /></a> : x.title}</b>
                {x.summary && <p className="xsmall muted" style={{ marginTop: 2 }}>{x.summary}</p>}
              </div>
              <SourceChip source={x.source} />
            </div>
          )) : <p className="small faint">No policy pages found. Add yours to the knowledge base so the AI can quote them.</p>}
        </Card>
        <Card title="Questions your site answers" icon="chat" sub={p.faqs.length ? 'Now help articles, and grounding for the Copilot' : undefined}>
          {p.faqs.length ? p.faqs.slice(0, 10).map((f) => (
            <details key={f.q} className="list-item" style={{ display: 'block' }}>
              <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>{f.q}</summary>
              <p className="small muted mt-4">{f.a}</p>
            </details>
          )) : <p className="small faint">No FAQs found on the site.</p>}
        </Card>
      </div>

      {(p.pages_read.length > 0 || p.notes.length > 0) && (
        <Card className="mt-16" title="How we read it" icon="globe">
          <div className="grid g-2">
            <div>
              <b className="small">Pages read</b>
              <ul className="small mt-4" style={{ margin: 0, paddingLeft: 18 }}>{p.pages_read.slice(0, 14).map((u) => <li key={u} className="ellipsis">{safeUrl(u) ? <a href={u} target="_blank" rel="noreferrer">{u.replace(/^https?:\/\/(www\.)?/, '')}</a> : u}</li>)}</ul>
            </div>
            <div>
              <b className="small">What we could not read</b>
              {p.notes.length ? <ul className="small muted mt-4" style={{ margin: 0, paddingLeft: 18 }}>{p.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p className="small faint mt-4">Nothing missing.</p>}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
