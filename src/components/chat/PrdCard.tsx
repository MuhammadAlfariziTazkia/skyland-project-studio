import type { ComponentChildren } from 'preact';
import type { ChatStrings } from '../../i18n/chat';
import { prdSectionCount } from '../../lib/prd';
import type { Prd, PrdBasis } from '../../lib/schemas';
import { Collapsible } from './Collapsible';

interface Props {
  t: ChatStrings;
  prd: Prd;
  /** The revised version: says so and leads with what changed. */
  revised?: boolean;
  /** The first version after a revision replaced it: dimmed and labelled. */
  superseded?: boolean;
  children?: ComponentChildren;
}

/**
 * The compact PRD as a one-page document in the chat: what the site is, its pages, what visitors and the owner
 * can do, who prepares the material, and what is left out. Points the PM had to assume carry a small tag, so the
 * visitor knows exactly what to correct. `children` (the review buttons) sit below the folded text.
 */
export function PrdCard({ t, prd, revised = false, superseded = false, children }: Props) {
  const p = t.prd;
  const tag = (basis: PrdBasis) =>
    basis === 'assumed' && (
      <span class="prd-tag" title={p.assumedHint}>
        {p.assumed}
      </span>
    );
  const fromClient = prd.content.filter((c) => c.by === 'client');
  const byUs = prd.content.filter((c) => c.by === 'us');
  const points = (title: string, items: Prd['visitorCan']) =>
    items.length > 0 && (
      <section class="prd-sec">
        <h4>{title}</h4>
        <ul class="prd-points">
          {items.map((x) => (
            <li>
              {x.text}
              {tag(x.basis)}
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <article class={`prd ${superseded ? 'old' : ''}`} aria-label={`${p.label}: ${prd.title}`}>
      <header class="prd-head">
        <span class="prd-kicker">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 1.75h5.2L12.5 5v9.25H4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
            <path d="M9 1.9V5.2h3.3M6 8h4.5M6 10.5h4.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
          {p.label}
        </span>
        {revised && <span class="prd-ver">{p.revised}</span>}
        {superseded && <span class="prd-ver old">{p.previous}</span>}
      </header>
      <Collapsible more={p.more(prdSectionCount(prd))} less={p.less}>
        <h3 class="prd-title">{prd.title}</h3>
        <p class="prd-one">{prd.oneLiner}</p>
        {prd.changes.length > 0 && (
          <section class="prd-sec prd-changes">
            <h4>{p.changes}</h4>
            <ul class="prd-points">
              {prd.changes.map((c) => (
                <li>{c}</li>
              ))}
            </ul>
          </section>
        )}
        {prd.pages.length > 0 && (
          <section class="prd-sec">
            <h4>
              {p.pages} <span class="prd-count">{prd.pages.length}</span>
            </h4>
            <ol class="prd-pages">
              {prd.pages.map((pg, i) => (
                <li>
                  <span class="prd-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <b>{pg.name}</b>
                    {tag(pg.basis)}
                    {pg.purpose && <p>{pg.purpose}</p>}
                    {pg.contains.length > 0 && (
                      <div class="prd-chips">
                        {pg.contains.map((c) => (
                          <span>{c}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {(prd.audience || prd.mainAction) && (
          <dl class="prd-meta">
            {prd.audience && (
              <div>
                <dt>{p.audience}</dt>
                <dd>{prd.audience}</dd>
              </div>
            )}
            {prd.mainAction && (
              <div>
                <dt>{p.mainAction}</dt>
                <dd>{prd.mainAction}</dd>
              </div>
            )}
          </dl>
        )}
        {points(p.visitors, prd.visitorCan)}
        {points(p.owner, prd.ownerCan)}
        {prd.content.length > 0 && (
          <section class="prd-sec">
            <h4>{p.content}</h4>
            <div class="prd-cols">
              {[
                [p.fromClient, fromClient],
                [p.byUs, byUs],
              ].map(([label, items]) =>
                (items as Prd['content']).length ? (
                  <div>
                    <span class="prd-col-label">{label as string}</span>
                    <ul class="prd-points">
                      {(items as Prd['content']).map((c) => (
                        <li>
                          {c.text}
                          {tag(c.basis)}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null,
              )}
            </div>
          </section>
        )}
        {prd.notIncluded.length > 0 && (
          <section class="prd-sec">
            <h4>{p.notIncluded}</h4>
            <ul class="prd-points prd-out">
              {prd.notIncluded.map((n) => (
                <li>
                  <b>{n.need}</b>
                  {n.alternative && (
                    <span>
                      {' '}
                      {p.instead} {n.alternative}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {prd.assumptions.length > 0 && (
          <section class="prd-sec">
            <h4>{p.assumptions}</h4>
            <ul class="prd-points prd-ass">
              {prd.assumptions.map((a) => (
                <li>{a}</li>
              ))}
            </ul>
          </section>
        )}
      </Collapsible>
      {children}
    </article>
  );
}
