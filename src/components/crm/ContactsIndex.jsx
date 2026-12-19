import { useMemo, useState } from 'react'
import { Badge, Empty, Loading } from '../ui/index.jsx'

/* ============================================================
   CONTACTS — every contact route on every lead, in one table.

   A contact here belongs to its lead (sales_contacts.lead_id): opening
   one opens the lead, on its Contacts tab, where routes are added,
   removed and called. Nothing on this page sends anything, so it shows
   addresses as text, never as links that would open a mail client
   without the send gate being asked first.
   ============================================================ */

export default function ContactsIndex({ leads, loading, onOpen }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('name')
  const [dir, setDir] = useState('asc')

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const all = leads.flatMap((lead) => (lead.contacts || []).map((c, i) => ({ key: `${lead.id}-${i}`, lead, c })))
    const hit = term
      ? all.filter(({ lead, c }) => [c.name, c.role, c.email, c.phone, lead.company].join(' ').toLowerCase().includes(term))
      : all
    const key = {
      name: ({ c }) => String(c.name || '').toLowerCase(),
      company: ({ lead }) => String(lead.company || '').toLowerCase(),
      reliability: ({ c }) => Number(c.confidence) || 0,
    }[sort]
    return [...hit].sort((a, b) => {
      const x = key(a), y = key(b)
      return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'asc' ? 1 : -1)
    })
  }, [leads, q, sort, dir])

  const total = leads.reduce((n, l) => n + (l.contacts?.length || 0), 0)
  const by = (col) => {
    if (sort === col) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSort(col); setDir(col === 'reliability' ? 'desc' : 'asc') }
  }
  const th = (col, label, className = '') => (
    <th scope="col" className={className} aria-sort={sort === col ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="crm-tbl__sort" onClick={() => by(col)}>
        {label}
        <svg className={`crm-tbl__dir ${sort === col ? 'is-on' : ''} ${sort === col && dir === 'asc' ? 'is-up' : ''}`}
             viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" focusable="false">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </th>
  )

  return (
    <div className="crm-index">
      <header className="crm-head">
        <div className="crm-head__text">
          <h1 className="crm-head__title">Contacts</h1>
          <p className="crm-head__sub">{rows.length} of {total} routes, across {leads.length} leads</p>
        </div>
      </header>
      <section className="crm-filters" aria-label="Contact filters">
        <div className="crm-filter crm-filter--grow">
          <label className="label" htmlFor="crm-contact-find">Find</label>
          <input id="crm-contact-find" className="input" type="search" value={q} placeholder="Name, role, address or company"
            onChange={(e) => setQ(e.target.value)} />
        </div>
      </section>

      {loading && !leads.length ? <Loading label="Loading contacts" /> : rows.length === 0 ? (
        <Empty>{total ? 'No contact matches that.' : 'No contact routes recorded yet. They are added on each lead\u2019s Contacts tab.'}</Empty>
      ) : (
        <div className="crm-tbl__wrap">
          <table className="crm-tbl crm-tbl--contacts">
            <thead>
              <tr>
                {th('name', 'Name')}
                <th scope="col" className="crm-tbl__opt">Role</th>
                {th('company', 'Company')}
                <th scope="col">Email</th>
                <th scope="col" className="crm-tbl__opt">Phone or form</th>
                {th('reliability', 'Reliability', 'crm-tbl__num')}
                <th scope="col" className="crm-tbl__wide">Stage</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, lead, c }) => (
                <tr key={key} className="crm-contactrow" onClick={() => onOpen(lead.id, 'contacts')}>
                  <td className="crm-tbl__company">
                    <button type="button" className="crm-tbl__open" onClick={(e) => { e.stopPropagation(); onOpen(lead.id, 'contacts') }}>
                      {c.name || 'Contact route'}
                    </button>
                  </td>
                  <td className="crm-tbl__opt" data-label="Role">{c.role || '\u2014'}</td>
                  <td data-label="Company">{lead.company}</td>
                  <td className="crm-tbl__addr" data-label="Email">{c.email || '\u2014'}</td>
                  <td className="crm-tbl__opt crm-tbl__addr" data-label="Phone">{c.phone || '\u2014'}</td>
                  <td className="crm-tbl__num" data-label="Reliability">{c.confidence ? `${c.confidence}%` : '\u2014'}</td>
                  <td className="crm-tbl__wide"><Badge status={lead.status}>{lead.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
