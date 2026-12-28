'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { DOCS, type Block, type L } from '@/lib/docs';
import { DocsViz } from './DocsViz';
import { Shell } from './Shell';

const QUICK = ['quickstart', 'deposit', 'orders', 'risk'];
const FACTS: [L, string][] = [
  [['Taker fee', 'Taker 手续费'], '0.06%'],
  [['Maker fee', 'Maker 手续费'], '0.02%'],
  [['Max leverage', '最高杠杆'], '20×'],
  [['Minimum order', '最小订单'], '$10'],
  [['Funding', '资金费'], '8h'],
  [['Deposit fee', '存入费'], '≈0.003 OKB'],
  [['Withdrawal fee', '提取费'], '1 USDC · 0.01 OKB'],
  [['Chain', '网络'], 'X Layer'],
];

function Blocks({ blocks, pick }: { blocks: Block[]; pick: (l: L) => string }) {
  return (
    <>
      {blocks.map((b, i) => {
        if ('p' in b) return <p key={i}>{pick(b.p)}</p>;
        if ('ul' in b)
          return (
            <ul key={i} className="dc__ul">
              {b.ul.map((x, j) => (
                <li key={j}>{pick(x)}</li>
              ))}
            </ul>
          );
        if ('steps' in b)
          return (
            <ol key={i} className="dc__steps">
              {b.steps.map(([h, d], j) => (
                <li key={j}>
                  <span className="num">{String(j + 1).padStart(2, '0')}</span>
                  <div>
                    <b>{pick(h)}</b>
                    <p>{pick(d)}</p>
                  </div>
                </li>
              ))}
            </ol>
          );
        if ('table' in b)
          return (
            <div key={i} className="dc__tw">
              <table className="dc__t">
                <thead>
                  <tr>
                    {b.table.head.map((h, j) => (
                      <th key={j}>{pick(h)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.table.rows.map((r, j) => (
                    <tr key={j}>
                      {r.map((c, k) => (
                        <td key={k} className={typeof c === 'string' ? 'num' : undefined}>
                          {typeof c === 'string' ? c : pick(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        if ('note' in b)
          return (
            <p key={i} className="dc__note" data-tone={b.tone ?? 'tip'}>
              {pick(b.note)}
            </p>
          );
        return <DocsViz key={i} kind={b.viz} />;
      })}
    </>
  );
}

function Body() {
  const { lang, t } = useLang();
  const pick = (l: L) => (lang === 'zh' ? l[1] : l[0]);
  const [q, setQ] = useState('');
  const [on, setOn] = useState(DOCS[0].id);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return DOCS;
    return DOCS.filter((d) => JSON.stringify([d.title, d.lead, d.blocks]).toLowerCase().includes(s));
  }, [q]);

  const groups = useMemo(() => {
    const m = new Map<string, { label: L; items: typeof DOCS }>();
    for (const d of shown) {
      const k = d.group[0];
      if (!m.has(k)) m.set(k, { label: d.group, items: [] });
      m.get(k)!.items.push(d);
    }
    return [...m.values()];
  }, [shown]);

  // Bagian yang sedang dibaca disorot di daftar isi.
  useEffect(() => {
    const els = shown.map((d) => document.getElementById(d.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (es) => {
        const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setOn(vis[0].target.id);
      },
      { rootMargin: '-80px 0px -65% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [shown]);

  // HP: chip bagian aktif digeser ke tengah deret daftar isi (tanpa menggulir halaman).
  useEffect(() => {
    if (!window.matchMedia('(max-width: 899px)').matches) return;
    const bar = document.querySelector<HTMLElement>('.dc__toc');
    const chip = bar?.querySelector<HTMLElement>('a[aria-current="true"]');
    if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
  }, [on]);

  return (
    <div className="dc">
      <aside className="dc__side">
        <label className="dc__search">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input value={q} placeholder={t('dc.search')} onChange={(e) => setQ(e.target.value)} aria-label={t('dc.search')} />
        </label>
        <nav className="dc__toc" aria-label={t('nav.docs')}>
          {groups.map((g) => (
            <div key={g.label[0]} className="dc__tg">
              <p>{pick(g.label)}</p>
              {g.items.map((d) => (
                <a key={d.id} href={`#${d.id}`} aria-current={on === d.id ? 'true' : undefined}>
                  {pick(d.title)}
                </a>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="dc__main">
        {!q && (
          <div className="dc__quick">
            {QUICK.map((id) => {
              const d = DOCS.find((x) => x.id === id)!;
              return (
                <a key={id} href={`#${id}`} data-hot={id === 'quickstart' ? '1' : undefined}>
                  <small>{pick(d.group)}</small>
                  <b>{pick(d.title)}</b>
                  <span>{pick(d.lead)}</span>
                </a>
              );
            })}
          </div>
        )}
        {shown.map((d) => (
          <section key={d.id} id={d.id} className="dc__sec">
            <p className="dc__k">{pick(d.group)}</p>
            <h2>{pick(d.title)}</h2>
            <p className="dc__lead">{pick(d.lead)}</p>
            <Blocks blocks={d.blocks} pick={pick} />
          </section>
        ))}
        {!shown.length && <p className="dc__none">{t('dc.none')}</p>}
        <div className="dc__end">
          <p>{t('dc.end')}</p>
          <Link href="/trade" className="btn btn--hot btn--sm">
            {t('cta.trade')}
          </Link>
        </div>
      </div>
      <aside className="dc__rail">
        <div className="dc__facts">
          <p className="dc__fh">{t('dc.facts')}</p>
          <dl>
            {FACTS.map(([k, v]) => (
              <div key={k[0]}>
                <dt>{pick(k)}</dt>
                <dd className="num">{v}</dd>
              </div>
            ))}
          </dl>
          <Link href="/trade" className="btn btn--hot btn--sm">
            {t('cta.trade')}
          </Link>
        </div>
      </aside>
    </div>
  );
}

export function DocsApp() {
  const { t } = useLang();
  return (
    <Shell title={t('nav.docs')} lead={t('dc.lead')} wide>
      <Body />
    </Shell>
  );
}
