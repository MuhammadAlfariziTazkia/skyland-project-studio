import { describe, expect, it } from 'vitest';
import pricing from '../data/pricing.json';
import { prdSystem, scopeSystem } from '../src/lib/openai';
import { normalizePrd, prdAssumed, prdSectionCount, prdSourceCount, prdText } from '../src/lib/prd';
import { ChatRequestSchema, LOCALES, PrdSchema, ScopeOrderSchema } from '../src/lib/schemas';

/*
 * The compact PRD between the questions and the invoice. None of these tests call OpenAI: they check the
 * schema that cleans the model's output, the evidence rules applied in code, and what the prompt says.
 */
const raw = {
  facts: [
    { source: 0, says: 'Website kafe' },
    { source: 2, says: 'Menu diubah sendiri' },
    { source: 9, says: 'not a real source' },
  ],
  title: 'Website Kafe Senja',
  oneLiner: 'Website kafe untuk melihat menu dan lokasi.',
  audience: 'Warga sekitar',
  mainAction: 'Datang ke kafe',
  pages: [
    { name: 'Beranda', purpose: 'Kesan pertama', contains: ['Foto utama', '', 'Jam buka'], basis: 'standard', refs: [] },
    { name: 'Menu', purpose: 'Daftar menu', contains: ['Foto', 'Harga'], basis: 'client', refs: [2, 7] },
    { name: 'Tentang', purpose: 'Cerita kafe', contains: [], basis: 'client', refs: [] },
    { purpose: 'no name, dropped' },
  ],
  visitorCan: [{ text: 'Chat WhatsApp', basis: 'standard', refs: [0] }],
  ownerCan: [
    { text: 'Mengubah menu di halaman admin', basis: 'client', refs: [2] },
    { text: 'Admin as standard', basis: 'standard', refs: [] },
  ],
  content: [{ text: 'Foto menu', by: 'robot', basis: 'weird', refs: [1] }],
  notIncluded: [{ need: 'Sinkron POS', alternative: 'Ubah menu manual' }],
  assumptions: ['Satu bahasa.'],
  changes: [],
};

describe('PRD schema and evidence', () => {
  it('cleans model output instead of failing on one bad entry', () => {
    const prd = PrdSchema.parse(raw);
    expect(prd.pages.map((p) => p.name)).toEqual(['Beranda', 'Menu', 'Tentang']);
    expect(prd.pages[0].contains).toEqual(['Foto utama', 'Jam buka']);
    expect(prd.content[0].by).toBe('client');
    expect(prd.content[0].basis).toBe('assumed');
    expect(PrdSchema.parse({ ...raw, pages: Array.from({ length: 12 }, (_, i) => ({ name: `P${i}`, purpose: '', contains: [], basis: 'client', refs: [0] })) }).pages).toHaveLength(8);
  });

  it('turns a "client" point without a real source into an assumption', () => {
    // Brief + 2 answers: sources 0, 1, 2 exist.
    const prd = normalizePrd(PrdSchema.parse(raw), prdSourceCount(2));
    expect(prd.facts.map((f) => f.source)).toEqual([0, 2]);
    expect(prd.pages[1]).toMatchObject({ basis: 'client', refs: [2] });
    expect(prd.pages[2].basis).toBe('assumed');
    expect(prd.pages[0].basis).toBe('standard');
    // Owner features are never "standard": every site has a homepage, not an admin.
    expect(prd.ownerCan[1].basis).toBe('assumed');
    expect(prdAssumed(prd)).toBe(3);
  });

  it('counts the revision note as one more source', () => {
    expect(prdSourceCount(3)).toBe(4);
    expect(prdSourceCount(3, '  ')).toBe(4);
    expect(prdSourceCount(3, 'Tambah FAQ')).toBe(5);
  });

  it('hands the scope step a readable plan without the reasoning notes', () => {
    const prd = normalizePrd(PrdSchema.parse(raw), 3);
    const text = prdText(prd);
    expect(text).toContain('Pages:\n- Beranda: Kesan pertama [Foto utama; Jam buka]');
    expect(text).toContain('Tentang: Cerita kafe (assumed)');
    expect(text).toContain('Sinkron POS → instead: Ubah menu manual');
    expect(text).not.toContain('not a real source');
    expect(prdSectionCount(prd)).toBe(6);
  });

  it('carries the approved PRD through the scope request and the order', () => {
    const prd = PrdSchema.parse(raw);
    const req = ChatRequestSchema.parse({ mode: 'scope', locale: 'id', brief: 'kafe', prd });
    expect(req.mode === 'scope' && req.prd?.title).toBe('Website Kafe Senja');
    const rev = ChatRequestSchema.parse({ mode: 'prd', locale: 'id', brief: 'kafe', previous: prd, feedback: 'x'.repeat(900) });
    expect(rev.mode === 'prd' && rev.feedback.length).toBe(600);
    expect(ScopeOrderSchema.shape.prd.safeParse(undefined).success).toBe(true);
  });
});

describe('PRD prompt', () => {
  it('names the output language and keeps money, hours and timelines out', () => {
    for (const locale of LOCALES) expect(prdSystem(locale)).toContain('LANGUAGE:');
    const text = prdSystem('en');
    for (const r of Object.values(pricing.rubric.hourly_rate)) expect(text).not.toContain(String(r));
    expect(text).not.toMatch(/\b(IDR|JPY|USD|Rp)\b|¥|\$\d|\d+\s*(h|hours?|jam)\b/);
    expect(text).toMatch(/Never mention prices, money, hours/);
  });

  it('holds the PM to evidence and to what one developer builds', () => {
    const text = prdSystem('id');
    expect(text).toMatch(/facts: before anything else/);
    expect(text).toMatch(/Never add a capability the facts do not call for/);
    expect(text).toMatch(/at most 4 in the whole PRD/);
    for (const n of pricing.rubric.not_offered) expect(text, n.id).toContain(n.what);
    expect(text).toMatch(/licence, certification or regulatory approval/);
  });

  it('revises only what the client asked', () => {
    const text = prdSystem('id');
    expect(text).toMatch(/Apply exactly what the note asks, nothing else/);
    expect(text).toMatch(/changes: 1-4 short points/);
  });

  it('makes the approved PRD decide the breakdown', () => {
    const text = scopeSystem('id');
    expect(text).toMatch(/APPROVED PRD/);
    expect(text).toMatch(/Add no capability the PRD does not contain/);
    expect(text).toMatch(/the PRD wins/);
  });
});
