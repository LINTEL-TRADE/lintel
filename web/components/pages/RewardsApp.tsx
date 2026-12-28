'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useWallet, WalletProvider } from '@/lib/wallet';
import { fmtUsd, fmtUsdCompact } from '@/lib/format';
import { TopBar } from '../trade/TopBar';
import { WalletModal } from '../trade/WalletUI';

/** Hitung mundur ke akhir minggu (Senin 00:00 UTC). */
function WeekEnd() {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const f = () => {
      const now = new Date();
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + ((8 - now.getUTCDay()) % 7 || 7)));
      const s = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
      const p = (n: number) => String(n).padStart(2, '0');
      if (ref.current) ref.current.textContent = `${Math.floor(s / 86400)}d ${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
    };
    f();
    const id = setInterval(f, 1000);
    return () => clearInterval(id);
  }, []);
  return <span ref={ref} className="num" />;
}

export function Board() {
  const { t } = useLang();
  const w = useWallet();
  const [by, setBy] = useState<'v' | 'p'>('v');
  const [data, setData] = useState<{ rows: { a: string; v: number; p: number }[]; fees: number } | null>(null);
  useEffect(() => {
    let stop = false;
    fetch(`/api/board?by=${by}`)
      .then((r) => r.json())
      .then((j) => !stop && setData(j))
      .catch(() => !stop && setData({ rows: [], fees: 0 }));
    return () => {
      stop = true;
    };
  }, [by]);
  const me = w.address?.toLowerCase();
  const rows = (data?.rows ?? []).map((r) => ({ a: r.a, v: r.v, p: r.p, you: !!me && r.a.toLowerCase() === me }));
  return (
    <div className="lb">
      <div className="lb__head">
        <div>
          <h2 className="pf__h">{t('lb.title')}</h2>
          <p className="lb__ends">
            {t('lb.ends')} <WeekEnd />
          </p>
        </div>
        <div className="lb__pool">
          <p className="pf__k">{t('lb.pool')}</p>
          <p className="lb__pv">{t('pf.soon')}</p>
          <p className="lb__pd">{t('lb.poold')}</p>
        </div>
      </div>
      <div className="lb__bar">
        <div className="tt__seg lb__seg">
          <button type="button" aria-pressed={by === 'v'} onClick={() => setBy('v')}>
            {t('lb.byvol')}
          </button>
          <button type="button" aria-pressed={by === 'p'} onClick={() => setBy('p')}>
            {t('lb.bypnl')}
          </button>
        </div>
      </div>
      <table className="pt lb__tbl">
        <thead>
          <tr>
            <th>{t('lb.rank')}</th>
            <th>{t('lb.trader')}</th>
            <th>{t('lb.vol')}</th>
            <th>{t('lb.pnl')}</th>
          </tr>
        </thead>
        <tbody>
          {data && !rows.length && (
            <tr>
              <td colSpan={4} className="lb__empty">
                {t('lb.empty')}
              </td>
            </tr>
          )}
          {rows.map((r, i) => (
            <tr key={r.a} data-you={r.you ? '1' : undefined}>
              <td className="num">
                <span className="lb__rank" data-top={i < 3 ? String(i + 1) : undefined}>
                  {i + 1}
                </span>
              </td>
              <td className="num">
                {r.a.slice(0, 6)}…{r.a.slice(-4)}
                {r.you && <em className="lb__me">{t('lb.you')}</em>}
              </td>
              <td className="num">{fmtUsdCompact(r.v)}</td>
              <td className={`num ${r.p >= 0 ? 'up' : 'down'}`}>{fmtUsd(r.p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lb__note">{t('lb.live')}</p>
    </div>
  );
}

export function Referral() {
  const { t } = useLang();
  const [vol, setVol] = useState(50); // 0..100 pada skala log $10K..$10M
  const monthly = Math.round(10_000 * Math.pow(1000, vol / 100));
  // Bagian kita dari fee taker 0,03%; pengundang menerima 25% darinya.
  const earn = monthly * 0.0003 * 0.25;
  return (
    <div className="rf">
      <h2 className="pf__h">{t('rf.title')}</h2>
      <div className="rf__split">
        <div className="rf__big">
          <p className="pf__k">{t('rf.you')}</p>
          <p className="rf__n">25%</p>
        </div>
        <div className="rf__big rf__big--chalk">
          <p className="pf__k">{t('rf.they')}</p>
          <p className="rf__n">10%</p>
        </div>
      </div>
      <ol className="rf__steps">
        {(['rf.s1', 'rf.s2', 'rf.s3'] as const).map((k, i) => (
          <li key={k}>
            <span className="num">{i + 1}</span>
            {t(k)}
          </li>
        ))}
      </ol>
      <div className="rf__link">
        <p className="pf__k">{t('rf.link')}</p>
        <Link href="/referral" className="btn btn--hot btn--sm">
          {t('rf3.open')}
        </Link>
      </div>
      <div className="rf__calc">
        <p>
          {t('rf.calc')} <b className="num">{fmtUsdCompact(monthly)}</b> {t('rf.month')}, {t('rf.est')} <b className="num rf__earn">${earn.toFixed(0)}</b> {t('rf.month')}.
        </p>
        <input type="range" min={0} max={100} value={vol} aria-label={t('rf.calc')} onChange={(e) => setVol(Number(e.target.value))} style={{ ['--heat' as string]: vol / 100 }} />
      </div>
    </div>
  );
}

export function RewardsApp() {
  const { t } = useLang();
  return (
    <WalletProvider>
      <div className="pg">
        <TopBar />
        <main className="pg__main">
          <header className="pg__head">
            <h1 className="display">{t('rw2.title')}</h1>
            <p className="pg__lead">{t('rw2.lead')}</p>
          </header>
          <section className="rw2">
            <div className="pf__panel">
              <Board />
            </div>
            <div className="rw2__side">
              <div className="pf__panel">
                <Referral />
              </div>
              <div className="pf__panel ss">
                <h2 className="pf__h">{t('ss.title')}</h2>
                <ol className="ss__list">
                  <li data-now="1">
                    <span className="ss__tag">{t('ss.now')}</span>
                    <b>{t('ss.s0')}</b>
                    <p>{t('ss.s0d')}</p>
                  </li>
                  <li>
                    <span className="ss__tag">{t('ss.next')}</span>
                    <b>{t('ss.s1')}</b>
                    <p>{t('ss.s1d')}</p>
                  </li>
                </ol>
                <p className="ss__d">{t('ss.d')}</p>
              </div>
            </div>
          </section>
        </main>
        <WalletModal />
      </div>
    </WalletProvider>
  );
}
