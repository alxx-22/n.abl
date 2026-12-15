// The email that takes a demo code to a prospect, drafted here so the
// console and n.abl's own CRM send the same words. It is only ever a draft:
// it opens in the sender's own mailbox, to check and send themselves.

export type Product = 'reception' | 'crm';
export const PRODUCTS: Product[] = ['reception', 'crm'];

const NAMES: Record<Product, string> = { reception: 'AI receptionist', crm: 'AI CRM' };
const WHAT: Record<Product, string> = {
  reception: "Call the receptionist as your customers would: it answers, books and takes messages in your business's name.",
  crm: 'The CRM is set up around your business, with your brand, what you sell and your prices, and filled with practice data to try things on.',
};

/** Which products a request asked for: any of the known ones, the receptionist if none. */
export function productsOf(raw: unknown): Product[] {
  const asked = Array.isArray(raw) ? raw.map(String) : typeof raw === 'string' ? raw.split(',') : [];
  const out = PRODUCTS.filter((p) => asked.map((a) => a.trim().toLowerCase()).includes(p));
  return out.length ? out : ['reception'];
}

/** Each product's one-click link. The code rides after the #, which never reaches a server log or another site. */
export function productLinks(origin: string, key: string, products: Product[]): Partial<Record<Product, string>> {
  return Object.fromEntries(products.map((p) => [p, `${origin}/demo/${p === 'crm' ? 'crm/' : 'reception'}#key=${key}`]));
}

export function inviteEmail(o: {
  person_name: string; company: string | null; products: Product[]; links: Partial<Record<Product, string>>; key: string; expires_at: Date;
}): { subject: string; body: string } {
  const first = o.person_name.trim().split(/\s+/)[0] || 'there';
  const names = o.products.map((p) => NAMES[p]);
  const what = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  const until = o.expires_at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/London' });
  const lines = [
    `Hi ${first},`,
    '',
    `Here is your private demo of our ${what}${o.company ? `, set up for ${o.company}` : ''}.`,
    '',
    ...o.products.flatMap((p) => [`${o.products.length > 1 ? `${NAMES[p]}: ` : 'Open it here: '}${o.links[p]}`]),
    `Your code: ${o.key}`,
    '',
    ...o.products.map((p) => WHAT[p]),
    '',
    'Anyone on your team can open it with the same code, and you will all see the same demo. Every customer in it is made up, nothing is ever sent from it, and the AI runs on Google\'s Gemini, so please use made-up details when you try it.',
    '',
    `The code works until ${until}. If you would like longer, or have any questions, just reply to this email.`,
    '',
    'Best wishes,',
    'n.abl',
  ];
  return { subject: `Your ${what} demo${o.company ? ` for ${o.company}` : ''}`, body: lines.join('\n') };
}

/** A mailto: link holding the draft, for the sender's own mail app. */
export function mailto(to: string | null, email: { subject: string; body: string }): string {
  return `mailto:${to ? encodeURI(to.trim()) : ''}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`;
}
