'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useWallet } from '@/lib/wallet';
import { useGeo } from '@/lib/geo';
import { getRef } from '@/lib/ref';
import { NET, tokOf } from '@/lib/orderly/config';
import { useOrderly, type Phase } from '@/lib/orderly/useOrderly';
import { fmtFixed } from '@/lib/trade';
import { Coin } from '../Coin';

const ORDER: Phase[] = ['wallet', 'chain', 'register', 'key', 'ready'];

/** Pesan untuk wilayah yang diblokir: setor dan trading ditutup, tarik dana tetap bisa. */
export function GeoNote() {
  const { t } = useLang();
  const w = useWallet();
  const g = useGeo(w.address);
  if (!g.blocked) return null;
  return <p className="tn__geo">{t('tn.geo', { r: g.region })}</p>;
}

/** Langkah menyiapkan akun Live. Setiap langkah butuh persetujuan pengguna di dompetnya sendiri. */
export function Onboard() {
  const { t } = useLang();
  const w = useWallet();
  const o = useOrderly();
  const g = useGeo(w.address);
  const at = ORDER.indexOf(o.phase);
  const ref = getRef();
  const steps: { k: Key; d?: Key; btn?: Key; on: () => void; busy: string }[] = [
    { k: 'tn.s1', btn: 'tr.connect', on: () => w.setOpen(true), busy: '' },
    { k: 'tn.s2', d: 'tn.d2', btn: 'tn.switch', on: () => o.act.chain(), busy: 'chain' },
    { k: 'tn.s3', d: 'tn.d3', btn: 'tn.sign', on: () => o.act.register(), busy: 'register' },
    { k: 'tn.s4', d: 'tn.d4', btn: 'tn.sign', on: () => o.act.key(), busy: 'key' },
  ];
  if (g.blocked)
    return (
      <div className="tn">
        <p className="tn__h">{t('tn.setup')}</p>
        <GeoNote />
      </div>
    );
  return (
    <div className="tn">
      <p className="tn__h">{t('tn.setup')}</p>
      <ol className="tn__steps">
        {steps.map((s, i) => {
          const state = i < at ? 'done' : i === at ? 'now' : 'next';
          return (
            <li key={s.k} data-state={state}>
              <span className="tn__dot num">{state === 'done' ? '✓' : i + 1}</span>
              <div>
                <b>{t(s.k)}</b>
                {state === 'now' && s.d && <small>{t(s.d)}</small>}
              </div>
              {state === 'now' && s.btn && (
                <button type="button" className="btn btn--hot btn--sm" disabled={!!o.busy} onClick={s.on}>
                  {o.busy && o.busy === s.busy ? t('tn.working') : t(s.btn)}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {ref && <p className="tn__note">{t('tn.ref', { c: ref })}</p>}
    </div>
  );
}

const Glyph = ({ sym, logo, size = 18 }: { sym: string; logo: string; size?: number }) =>
  logo ? <Coin base={sym} src={logo} size={size} /> : <span className="coin coin--none" style={{ width: size, height: size }} aria-hidden="true" />;

/** Dana Live: setor dari dompet X Layer ke Orderly, atau tarik kembali ke dompet. */
export function LiveFunds() {
  const { t } = useLang();
  const w = useWallet();
  const o = useOrderly();
  const g = useGeo(w.address);
  const [tab, setTab] = useState<'dep' | 'wd'>('dep');
  const [sym, setSym] = useState('USDC');
  const [amt, setAmt] = useState('');
  if (o.phase !== 'ready') return <Onboard />;
  const tk = tokOf(sym);
  const held = o.data.holding.find((h) => h.token === sym)?.holding ?? 0;
  const inWallet = o.data.wallet[sym] ?? 0;
  const free = o.data.pos?.free_collateral ?? 0;
  const max = tab === 'dep' ? (sym === 'OKB' ? Math.max(0, inWallet - 0.002) : inWallet) : Math.min(held, sym === 'OKB' ? held : Math.max(0, free));
  const n = Number(amt) || 0;
  const dp = sym === 'OKB' ? 4 : 2;
  const busy = o.busy === 'deposit' || o.busy === 'withdraw';
  const blocked = tab === 'dep' && g.blocked;

  return (
    <div className="tn tn--funds">
      <div className="tn__tabs" role="tablist">
        {(
          [
            ['dep', 'tn.deposit'],
            ['wd', 'tn.withdraw'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => (setTab(k), setAmt(''))}>
            {t(l)}
          </button>
        ))}
      </div>
      <div className="tn__toks" role="group">
        {NET.tokens.map((x) => (
          <button key={x.sym} type="button" aria-pressed={sym === x.sym} onClick={() => (setSym(x.sym), setAmt(''))}>
            <Glyph sym={x.sym} logo={x.logo} />
            <span>
              <b>{x.name}</b>
              <small className="num">{Math.round(x.w * 100)}%</small>
            </span>
          </button>
        ))}
      </div>
      <dl className="tn__bal">
        <div>
          <dt>{t('tn.wallet')}</dt>
          <dd className="num">
            {fmtFixed(inWallet, dp)} <small>{tk.name}</small>
          </dd>
        </div>
        <div>
          <dt>{t('tn.inorderly')}</dt>
          <dd className="num">
            {fmtFixed(held, dp)} <small>{tk.name}</small>
          </dd>
        </div>
      </dl>
      <label className="tt__field">
        <span className="tt__lab">{tab === 'dep' ? t('tn.amtdep') : t('tn.amtwd')}</span>
        <input className="num" inputMode="decimal" value={amt} placeholder="0" onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
        <button type="button" className="tt__mini" onClick={() => setAmt(max > 0 ? String(Number(max.toFixed(dp))) : '')}>
          {t('x.max')}
        </button>
        <em>{tk.name}</em>
      </label>
      {blocked ? (
        <GeoNote />
      ) : (
        <button
          type="button"
          className="btn btn--hot tn__go"
          disabled={busy || !(n > 0) || n > max + 1e-9}
          onClick={() => (tab === 'dep' ? o.act.deposit(sym, n) : o.act.withdraw(sym, n)).then(() => setAmt(''))}
        >
          {busy ? (o.busy === 'deposit' ? (o.step === 'approve' ? t('tn.approving') : t('tn.depositing')) : t('tn.working')) : tab === 'dep' ? t('tn.deposit') : t('tn.withdraw')}
        </button>
      )}
      <p className="tn__note">{tab === 'dep' ? t('tn.depnote') : t('tn.wdnote', { f: String(tk.fee), s: tk.name })}</p>
      {tab === 'dep' && (
        <div className="tn__links">
          <Link href="/swap">{t('tn.toswap')}</Link>
          <Link href="/bridge">{t('tn.tobridge')}</Link>
        </div>
      )}
    </div>
  );
}
