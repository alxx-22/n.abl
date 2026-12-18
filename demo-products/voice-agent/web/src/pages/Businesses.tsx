import { useEffect, useState, type CSSProperties } from 'react';
import { ADMIN_API, BASE, api } from '../api.ts';
import { MicIcon } from '../components/Icons.tsx';
import { toast } from '../components/Toaster.tsx';
import { Link } from '../router.tsx';
import type { Profile } from '../types.ts';
import { Logo } from '../components/Logo.tsx';

const TYPE: Record<string, string> = {
  restaurant: 'Restaurant', cafe: 'Café and takeaway', takeaway: 'Takeaway', pub: 'Pub',
  hotel: 'Hotel and spa', salon: 'Salon', barber: 'Barber', other: 'Business',
};

// Our own demo businesses, each a way onto its board. The portal lists them
// too (Demos); this is the same list for running the server on its own.
export function Businesses() {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);

  useEffect(() => {
    document.title = 'Demo businesses · n.abl Reception';
    (async () => {
      const { tenants } = await api<{ tenants: { slug: string }[] }>(`${ADMIN_API}/tenants`);
      setProfiles(await Promise.all(tenants.map((t) => api<{ profile: Profile }>(`${ADMIN_API}/tenants/${t.slug}`).then((d) => d.profile))));
    })().catch((e: Error) => toast(e.message));
  }, []);

  return (
    <>
      <div className="top">
        <span className="brand">
          <Logo /> <span className="product">Reception</span>
        </span>
        <span className="badge warn">Our demo businesses</span>
      </div>
      <main>
        <section className="intro">
          <p className="eyebrow">For the n.abl team</p>
          <h1>Talk to an AI receptionist</h1>
          <p>Pick a business, press <b>Start a live call</b> and speak. Headphones work best.</p>
        </section>
        <div className="tenants">
          {profiles === null ? <p className="empty">Loading…</p> : null}
          {profiles?.map((p) => (
            <article key={p.slug} className="panel tenant-card" style={p.brand?.accent ? ({ '--accent': p.brand.accent } as CSSProperties) : undefined}>
              <h3>{p.name}</h3>
              <p>{p.summary}</p>
              <div className="row">
                <span className="badge">{TYPE[p.business_type] ?? p.business_type}</span>
                <span className="badge">Voice {p.voice}</span>
                {p.demo_pin ? <span className="badge info">PIN {p.demo_pin}</span> : null}
              </div>
              <div className="row">
                <Link to={`${BASE}/admin/board/${p.slug}`} className="button primary">
                  <MicIcon /> Start a live call
                </Link>
              </div>
            </article>
          ))}
        </div>
      </main>
    </>
  );
}
