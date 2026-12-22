import { describe, expect, it } from 'vitest';
import pricing from '../data/pricing.json';
import { followupSystem, interviewSystem, mockupSystem, rubricText, scopeSystem } from '../src/lib/openai';
import { FOLLOWUP_MAX, LOCALES } from '../src/lib/schemas';

/*
 * None of these tests call OpenAI. They assert what we send, which is the part we control.
 */
describe('chat prompts', () => {
  it('names the output language in every prompt', () => {
    for (const locale of LOCALES)
      for (const [name, prompt] of [['interview', interviewSystem(locale)], ['scope', scopeSystem(locale)], ['mockup', mockupSystem(locale)]] as const)
        expect(prompt.match(/LANGUAGE:/g)?.length, `${name}/${locale}`).toBeGreaterThanOrEqual(1);
  });

  it('gives the product manager every anchor and every refused kind of work', () => {
    const prompt = scopeSystem('id');
    for (const a of pricing.rubric.anchors) expect(prompt, a.id).toContain(`- ${a.id} [${a.tier.toUpperCase()}]`);
    for (const n of pricing.rubric.not_offered) expect(prompt, n.id).toContain(n.what);
    // The freelancer must not open doors the PM then has to close.
    for (const n of pricing.rubric.not_offered) expect(interviewSystem('id'), n.id).toContain(n.what);
  });

  it('never shows the model a rate, an hour count or a currency', () => {
    // The AI sizes work; it must not be able to reason about money. Hours are kept out too, because a model
    // that knows "L = 14 hours" starts negotiating sizes instead of describing the work.
    const text = rubricText() + scopeSystem('en') + interviewSystem('en') + followupSystem('en');
    for (const r of Object.values(pricing.rubric.hourly_rate)) expect(text).not.toContain(String(r));
    expect(text).not.toMatch(/\b(IDR|JPY|USD|Rp)\b|¥|\$\d|\d+\s*(h|hours?|jam)\b/);
  });

  it('caps the questions and keeps them about scope', () => {
    const prompt = interviewSystem('en');
    expect(prompt).toContain(`Never more than ${pricing.rubric.max_questions}`);
    expect(prompt).toMatch(/Never ask about budget, deadline, technology/);
  });

  it('teaches the freelancer what a quote needs instead of a list of questions to copy', () => {
    const prompt = interviewSystem('en');
    // Pages, content and materials decide the price, so they are no longer off limits (owner, 23 Dec 2026).
    const banned = prompt.slice(prompt.indexOf('Never ask about'), prompt.indexOf('\n', prompt.indexOf('Never ask about')));
    for (const word of ['pages', 'texts', 'photos', 'logo']) expect(banned, word).not.toContain(word);
    for (const dim of ['goal', 'pages', 'updates', 'content', 'actions', 'people', 'materials', 'special']) expect(prompt, dim).toContain(`. ${dim}:`);
    expect(prompt).toContain('WITHOUT GUESSING');
    expect(prompt).toMatch(/NOT questions to reuse/);
    expect(prompt).toMatch(/Do not copy this wording/);
    // The old travel example invited the model to reuse its questions verbatim.
    expect(prompt).not.toContain('Should customers be able to book a trip');
  });

  it('speaks to Indonesian clients as "Kak" and keeps the follow-up round small', () => {
    expect(interviewSystem('id')).toContain('"Kak"');
    expect(followupSystem('id')).toContain('"Kak"');
    expect(followupSystem('en')).toContain(`at most ${FOLLOWUP_MAX} questions`);
    expect(followupSystem('en')).toMatch(/Do not invent gaps/);
  });

  it('lets the PM count pages and content work but never price them', () => {
    const prompt = scopeSystem('en');
    for (const svc of pricing.rubric.services) expect(prompt, svc.id).toContain(`- ${svc.id}:`);
    expect(prompt).toMatch(/info_pages .*set qty/);
    expect(prompt).toContain('3. services:');
  });

  it('tells the PM to keep items independent and shared foundations single', () => {
    const prompt = scopeSystem('en');
    expect(prompt).toContain('B.requires contains A');
    expect(prompt).toContain('counted once');
  });
});
