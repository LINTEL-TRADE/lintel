'use client';

import Link from 'next/link';
import { useLang, type Key } from '@/lib/i18n';
import { useWallet } from '@/lib/wallet';
import { CHAINS, type LQuote, type Token, type XStep } from '@/lib/lifi';
import { useExec } from '@/lib/useLifi';
import { fmtFixed } from '@/lib/trade';

const STEPS: [XStep, Key][] = [
  ['chain', 'x.s1'],
  ['approve', 'x.s2'],
  ['send', 'x.s3'],
  ['bridge', 'x.s4'],
];
const ORDER: XStep[] = ['chain', 'approve', 'send', 'bridge', 'done'];

/** Tombol utama swap/bridge + langkah yang sedang berjalan + hasil akhir. */
export function XRun({
  label,
  from,
  amount,
  bal,
  q,
  quoting,
  toChain,
  refresh,
  onDone,
}: {
  label: string;
  from: Token;
  amount: number;
  bal: number | null;
  q: LQuote | null;
  quoting: boolean;
  toChain: number;
  refresh: () => Promise<LQuote | null>;
  onDone: () => void;
}) {
  const { t } = useLang();
  const w = useWallet();
  const x = useExec();
  const short = bal !== null && amount > bal;
  const cross = q ? q.tx.chainId !== toChain : false;

  const go = async () => {
    // Kutipan lama (lebih dari 30 detik) diambil ulang dulu supaya harga dan rute masih berlaku.
    const fresh = q && Date.now() - q.at < 30000 ? q : await refresh();
    if (!fresh) return;
    const r = await x.run(from, String(amount), fresh, toChain);
    if (r) onDone();
  };

  if (x.step) {
    const at = ORDER.indexOf(x.step);
    const explorer = q ? CHAINS[q.tx.chainId]?.explorer : '';
    return (
      <div className="xr" data-state={x.step}>
        <ol className="xr__steps">
          {STEPS.filter(([s]) => s !== 'bridge' || cross).map(([s, k]) => {
            const i = ORDER.indexOf(s);
            const st = x.step === 'failed' ? (i <= Math.max(at, 2) ? 'done' : 'next') : i < at ? 'done' : i === at ? 'now' : 'next';
            return (
              <li key={s} data-state={st}>
                <i aria-hidden="true" />
                {t(k)}
              </li>
            );
          })}
        </ol>
        {x.step === 'done' && <p className="xr__ok">{t('x.done')}</p>}
        {x.step === 'failed' && <p className="xr__bad">{t('x.failed')}</p>}
        {x.hash && explorer && (
          <a className="xr__tx num" href={`${explorer}/tx/${x.hash}`} target="_blank" rel="noopener noreferrer">
            {t('x.view')} {x.hash.slice(0, 10)}…
          </a>
        )}
        {(x.step === 'done' || x.step === 'failed') && (
          <div className="xr__btns">
            <Link href="/trade?deposit=1" className="btn btn--hot btn--sm">
              {t('x.deposit')}
            </Link>
            <button type="button" className="btn btn--line btn--sm" onClick={x.reset}>
              {t('x.again')}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!w.address)
    return (
      <button type="button" className="btn btn--hot sw__go" onClick={() => w.setOpen(true)}>
        {t('tr.connect')}
      </button>
    );
  return (
    <>
      <button type="button" className="btn btn--hot sw__go" disabled={!q || quoting || short || !(amount > 0)} onClick={go}>
        {short ? t('x.short') : quoting ? t('x.quoting') : label}
      </button>
      {q && <p className="sw__src">{t('x.min', { n: fmtFixed(q.min, q.min >= 100 ? 2 : 4) })}</p>}
    </>
  );
}
