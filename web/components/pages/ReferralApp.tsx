'use client';

import { useEffect, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useWallet } from '@/lib/wallet';
import { fmtUsdCompact } from '@/lib/format';
import { setMode, useMode } from '@/lib/mode';
import { useOrderly } from '@/lib/orderly/useOrderly';
import * as T from '@/lib/orderly/trade';
import { Onboard } from '../trade/LiveSetup';
import { Shell } from './Shell';

// Bagian kita dari fee taker 0,03%; pengundang menerima 25% darinya.
const SHARE = 0.0003 * 0.25;
const STEPS: [Key, string][] = [
  ['rf.s1', 'M6.5 9.5 9.5 6.5M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1'],
  ['rf.s2', 'M5.5 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM1.5 13c0-2.2 1.8-4 4-4s4 1.8 4 4M11 7.5a1.7 1.7 0 1 0 0-3.4M11.5 9.2c1.7.3 3 1.8 3 3.8'],
  ['rf.s3', 'M8 1.5v13M11 4.5H6.8a2 2 0 0 0 0 4h2.4a2 2 0 0 1 0 4H4.5'],
];

function Ico({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type RefData = { info: T.ORefInfo | null; auto: T.OAutoRef | null; refs: T.ORefee[] };

/** Data referral akun Live dari Orderly: kode, statistik, progres kode otomatis, teman yang diundang. */
function useRefData(): RefData | null {
  const o = useOrderly();
  const { phase, acc } = o;
  const [d, setD] = useState<RefData | null>(null);
  useEffect(() => {
    if (phase !== 'ready') {
      setD(null);
      return;
    }
    let stop = false;
    const load = async () => {
      const a = acc();
      if (!a) return;
      const [info, auto, refs] = await Promise.all([T.refInfo(a).catch(() => null), T.autoRef(a).catch(() => null), T.referees(a).catch(() => [])]);
      if (!stop) setD({ info, auto, refs });
    };
    load();
    const id = setInterval(load, 60000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [phase, acc]);
  return d;
}

function Body() {
  const { t } = useLang();
  const w = useWallet();
  const mode = useMode();
  const o = useOrderly();
  const rd = useRefData();
  const ri = rd?.info?.referrer_info;
  const code = ri?.referral_codes?.[0]?.code || rd?.auto?.auto_referral_code || '';
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState(10);
  const [vol, setVol] = useState(50); // 0..100 pada skala log $1K..$1M
  useEffect(() => setOrigin(window.location.origin), []);
  const link = code ? `${origin}/?ref=${code}` : '';
  const per = Math.round(1000 * Math.pow(1000, vol / 100));
  const month = friends * per * SHARE;
  const msg = `${t('rf2.msg')} ${link}`;

  return (
    <>
      <section className="rf2__hero">
        <div className="rf2__copy">
          <p className="pf__k">{t('rf2.kicker')}</p>
          <h2 className="rf2__h">{t('rf2.h')}</h2>
          <p className="rf2__sub">{t('rf2.sub')}</p>
          <div className="rf2__link">
            <p className="pf__k">{t('rf.link')}</p>
            {link ? (
              <>
                <div className="rf__row">
                  <code className="num">{link}</code>
                  <button
                    type="button"
                    className="btn btn--hot btn--sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(link).catch(() => {});
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                  >
                    {copied ? t('rf.copied') : t('rf.copy')}
                  </button>
                </div>
                <div className="rf2__share">
                  <a className="btn btn--line btn--sm" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">
                    {t('rf2.x')}
                  </a>
                  <a className="btn btn--line btn--sm" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('rf2.msg'))}`} target="_blank" rel="noopener noreferrer">
                    {t('rf2.tg')}
                  </a>
                </div>
              </>
            ) : !w.address ? (
              <button type="button" className="btn btn--hot" onClick={() => w.setOpen(true)}>
                {t('rf.connect')}
              </button>
            ) : mode !== 'live' ? (
              <button type="button" className="btn btn--hot" onClick={() => setMode('live')}>
                {t('rf3.golive')}
              </button>
            ) : o.phase !== 'ready' ? (
              <Onboard />
            ) : rd?.auto && rd.auto.required_volume > 0 ? (
              <div className="rf3__prog">
                <p>{t('rf3.unlock', { v: fmtUsdCompact(Math.max(0, rd.auto.required_volume - rd.auto.completed_volume)) })}</p>
                <i style={{ ['--w' as string]: Math.min(1, rd.auto.completed_volume / rd.auto.required_volume) }} />
              </div>
            ) : (
              <p className="rf3__wait">{rd ? t('rf3.nocode') : t('tn.working')}</p>
            )}
          </div>
        </div>
        <div className="rf2__art" aria-hidden="true">
          <div className="rf2__lava" />
          <p className="rf2__big num">25%</p>
          <p className="rf2__of">{t('rf2.of')}</p>
          <span className="rf2__chip">{t('rf2.off')}</span>
        </div>
      </section>

      <section className="rf2__stats">
        {(['rf2.st1', 'rf2.st2', 'rf2.st3', 'rf2.st4'] as Key[]).map((k, i) => (
          <div key={k} className="rf2__stat" data-hot={i === 3 ? '1' : undefined}>
            <p className="pf__k">{t(k)}</p>
            <p className="num rf2__sv">
              {i === 0 ? (ri?.total_invites ?? 0) : i === 1 ? (ri?.total_traded ?? 0) : i === 2 ? fmtUsdCompact(ri?.total_referee_volume ?? 0) : `$${(ri?.total_referrer_rebate ?? 0).toFixed(2)}`}
            </p>
            <small>{ri ? t('rf3.fromorderly') : t('rf3.needlive')}</small>
          </div>
        ))}
      </section>

      <section className="pf__panel rf2__how">
        <h2 className="pf__h">{t('rf2.how')}</h2>
        <ol>
          {STEPS.map(([k, d], i) => (
            <li key={k}>
              <span className="rf2__ico">
                <Ico d={d} />
              </span>
              <small className="num">0{i + 1}</small>
              <b>{t(k)}</b>
            </li>
          ))}
        </ol>
      </section>

      <section className="rf2__grid">
        <div className="pf__panel rf2__sim">
          <h2 className="pf__h">{t('rf2.calc')}</h2>
          <label className="rf2__sl">
            <span>
              {t('rf2.friends')} <b className="num">{friends}</b>
            </span>
            <input type="range" min={1} max={100} value={friends} onChange={(e) => setFriends(Number(e.target.value))} style={{ ['--heat' as string]: (friends - 1) / 99 }} />
          </label>
          <label className="rf2__sl">
            <span>
              {t('rf2.vol')} <b className="num">{fmtUsdCompact(per)}</b>
            </span>
            <input type="range" min={0} max={100} value={vol} onChange={(e) => setVol(Number(e.target.value))} style={{ ['--heat' as string]: vol / 100 }} />
          </label>
          <div className="rf2__res">
            <div>
              <p className="pf__k">{t('rf2.mo')}</p>
              <p className="num rf2__rv">${month >= 100 ? month.toFixed(0) : month.toFixed(2)}</p>
            </div>
            <div data-hot="1">
              <p className="pf__k">{t('rf2.yr')}</p>
              <p className="num rf2__rv">${(month * 12).toFixed(0)}</p>
            </div>
          </div>
          <div className="rf2__bars" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} style={{ transform: `scaleY(${((i + 1) / 12).toFixed(3)})` }} />
            ))}
          </div>
        </div>
        <div className="pf__panel rf2__top">
          <h2 className="pf__h">{t('rf3.invites')}</h2>
          {rd?.refs.length ? (
            <ol>
              {rd.refs.map((r, i) => (
                <li key={r.account_id}>
                  <span className="lb__rank" data-top={i < 3 ? String(i + 1) : undefined}>
                    {i + 1}
                  </span>
                  <b className="num">
                    {r.user_address.slice(0, 6)}…{r.user_address.slice(-4)}
                  </b>
                  <span>{r.trade_status}</span>
                  <span className="num">{fmtUsdCompact(r.volume || 0)}</span>
                  <span className="num up">${(r.referral_rebate || 0).toFixed(2)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rf3__wait">{t('rf3.noinv')}</p>
          )}
        </div>
      </section>

      <section className="pf__panel rf2__faq">
        <h2 className="pf__h">{t('rf2.faq')}</h2>
        {[1, 2, 3, 4, 5].map((i) => (
          <details key={i} open={i === 1}>
            <summary>{t(`rf2.q${i}` as Key)}</summary>
            <p>{t(`rf2.a${i}` as Key)}</p>
          </details>
        ))}
      </section>
    </>
  );
}

export function ReferralApp() {
  const { t } = useLang();
  return (
    <Shell title={t('nav.referral')} wide>
      <Body />
    </Shell>
  );
}
