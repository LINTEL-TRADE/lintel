'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { fmtUsdCompact } from '@/lib/format';
import type { Liq } from '@/app/api/liqs/route';
import { Coin } from '../Coin';

/** Feed likuidasi asli dari Orderly, diperbarui tiap 5 detik. */
export function LiqFeed() {
  const { t } = useLang();
  const [rows, setRows] = useState<Liq[]>([]);
  useEffect(() => {
    let stop = false;
    const load = () =>
      fetch('/api/liqs', { cache: 'no-store' })
        .then((r) => r.json())
        .then((j) => !stop && setRows(j.liqs ?? []))
        .catch(() => {});
    load();
    const id = setInterval(() => !document.hidden && load(), 5000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);
  return (
    <ul className="bk__liqs">
      {rows.slice(0, 30).map((l, i) => (
        <li key={`${l.t}${l.s}${i}`}>
          <Coin base={l.s} size={16} />
          <span>
            <b>{l.s}</b>
            <small className={l.side === 1 ? 'down' : 'up'}>{t(l.side === 1 ? 'bk.longliq' : 'bk.shortliq')}</small>
          </span>
          <span className="num">
            {fmtUsdCompact(l.n)}
            <small>@ {l.p >= 1000 ? l.p.toFixed(1) : l.p >= 1 ? l.p.toFixed(3) : l.p.toPrecision(4)}</small>
          </span>
          <span className="num bk__lt">{new Date(l.t).toLocaleTimeString('en-GB', { hour12: false })}</span>
        </li>
      ))}
      {!rows.length && <li className="bk__none">{t('tr.empty')}</li>}
    </ul>
  );
}
