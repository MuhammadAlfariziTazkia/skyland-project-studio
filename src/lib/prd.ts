// The compact PRD (src/lib/schemas.ts → PrdSchema): helpers shared by the server, the chat and the emails.
// Nothing here knows prices: the PRD describes what gets built, the signed scope prices it.
import type { Prd, PrdBasis, PrdPoint } from './schemas';

/** Sources a PRD can cite: the brief (0), each answer (1..n) and, on a revision, the visitor's note (n+1). */
export const prdSourceCount = (answers: number, feedback = '') => 1 + answers + (feedback.trim() ? 1 : 0);

/**
 * Holds the model to its evidence. References to sources that do not exist are dropped, and a point that says
 * it comes from the client but cites nothing becomes an assumption, which the chat marks for the visitor to
 * correct. Owner features and content work are never "standard": every site has a homepage, but not an admin.
 */
export function normalizePrd(prd: Prd, sourceCount: number): Prd {
  const ok = (refs: number[]) => refs.filter((r) => r < sourceCount);
  const fix = <T extends { basis: PrdBasis; refs: number[] }>(p: T, standardAllowed: boolean): T => {
    const refs = ok(p.refs);
    let basis = p.basis;
    if (basis === 'standard' && !standardAllowed) basis = refs.length ? 'client' : 'assumed';
    if (basis === 'client' && !refs.length) basis = 'assumed';
    return { ...p, refs, basis };
  };
  return {
    ...prd,
    facts: prd.facts.filter((f) => f.source < sourceCount),
    pages: prd.pages.map((p) => fix(p, true)),
    visitorCan: prd.visitorCan.map((p) => fix(p, true)),
    ownerCan: prd.ownerCan.map((p) => fix(p, false)),
    content: prd.content.map((p) => fix(p, false)),
  };
}

/** How many of the reader-facing sections have something in them (the "read more" button counts them). */
export function prdSectionCount(prd: Prd): number {
  return [prd.changes, prd.pages, prd.visitorCan, prd.ownerCan, prd.content, prd.notIncluded, prd.assumptions].filter((a) => a.length).length;
}

/** Points the PM had to assume, across every list. */
export function prdAssumed(prd: Prd): number {
  const all: { basis: PrdBasis }[] = [...prd.pages, ...prd.visitorCan, ...prd.ownerCan, ...prd.content];
  return all.filter((p) => p.basis === 'assumed').length;
}

const bullets = (items: string[]) => items.map((x) => `- ${x}`).join('\n');
const mark = (p: { basis: PrdBasis }) => (p.basis === 'assumed' ? ' (assumed)' : '');

/** Plain text for a prompt: the approved PRD as the product manager handed it over. No reasoning notes. */
export function prdText(prd: Prd): string {
  const point = (p: PrdPoint) => `${p.text}${mark(p)}`;
  const parts = [
    `${prd.title} — ${prd.oneLiner}`,
    prd.audience && `Audience: ${prd.audience}`,
    prd.mainAction && `Main action: ${prd.mainAction}`,
    prd.pages.length && `Pages:\n${bullets(prd.pages.map((p) => `${p.name}: ${p.purpose}${p.contains.length ? ` [${p.contains.join('; ')}]` : ''}${mark(p)}`))}`,
    prd.visitorCan.length && `Visitors can:\n${bullets(prd.visitorCan.map(point))}`,
    prd.ownerCan.length && `The owner can:\n${bullets(prd.ownerCan.map(point))}`,
    prd.content.length && `Content and materials:\n${bullets(prd.content.map((c) => `${c.by === 'us' ? '[we make it] ' : '[client provides] '}${point(c)}`))}`,
    prd.notIncluded.length && `Not included:\n${bullets(prd.notIncluded.map((n) => `${n.need}${n.alternative ? ` → instead: ${n.alternative}` : ''}`))}`,
    prd.assumptions.length && `Assumptions:\n${bullets(prd.assumptions)}`,
  ];
  return parts.filter(Boolean).join('\n\n');
}
