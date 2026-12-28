'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useOnScreen, useReducedMotion, useReveal } from '@/lib/hooks';
import { fmtUsdCompact } from '@/lib/format';

type Row = { id: string; who: string; v: number };
const START: Row[] = [
  { id: 'a', who: '0x7a3f…e21c', v: 4_820_000 },
  { id: 'b', who: '0x19bd…04aa', v: 4_410_000 },
  { id: 'you', who: '', v: 3_960_000 },
  { id: 'c', who: '0xc55e…9b07', v: 3_540_000 },
  { id: 'd', who: '0x02f1…77d3', v: 2_980_000 },
];

/** Papan peringkat contoh: baris bertukar tempat saat volume bertambah. */
function Board() {
  const { t } = useLang();
  const [ref, on] = useOnScreen<HTMLDivElement>();
  const reduced = useReducedMotion();
  const [rows, setRows] = useState(START);

  useEffect(() => {
    if (!on || reduced) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setRows((cur) => {
        if (cur.some((r) => r.v > 9_000_000)) return START;
        return cur.map((r) => ({ ...r, v: r.v + (r.id === 'you' ? 120_000 + Math.random() * 360_000 : Math.random() * 280_000) }));
      });
    }, 2200);
    return () => clearInterval(id);
  }, [on, reduced]);

  const order = [...rows].sort((a, b) => b.v - a.v).map((r) => r.id);

  return (
    <div className="board" ref={ref} style={{ ['--rows' as string]: rows.length }}>
      {rows.map((r) => {
        const rank = order.indexOf(r.id);
        return (
          <div className="board__row" key={r.id} data-you={r.id === 'you' ? '1' : undefined} style={{ transform: `translateY(${rank * 100}%)` }}>
            <span className="num board__rank">{rank + 1}</span>
            <span className={r.id === 'you' ? 'board__who' : 'board__who num'}>{r.id === 'you' ? t('rw.you') : r.who}</span>
            <span className="num board__v">{fmtUsdCompact(r.v)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Rewards() {
  const { t } = useLang();
  const reveal = useReveal<HTMLElement>();

  return (
    <section className="rw" id="rewards" ref={reveal}>
      <h2 className="display rv">
        {t('rw.a')} {t('rw.b')}
      </h2>

      <div className="rw__grid rv rv--b">
        <article className="rw__card rw__card--hot">
          <p className="rw__k">{t('rw.fees')}</p>
          <div className="rw__fees">
            <p>
              <b>0.02%</b>
              <span>{t('rw.maker')}</span>
            </p>
            <p>
              <b>0.06%</b>
              <span>{t('rw.taker')}</span>
            </p>
          </div>
        </article>

        <article className="rw__card rw__card--chalk rw__card--board">
          <div>
            <p className="rw__k">
              {t('rw.board')}
              <em>{t('rw.example')}</em>
            </p>
            <p className="rw__big">20%</p>
            <p className="rw__d">{t('rw.boardd')}</p>
          </div>
          <Board />
        </article>

        <article className="rw__card rw__card--ink">
          <p className="rw__k">{t('rw.ref')}</p>
          <div className="rw__ref">
            <p className="rw__big rw__big--hot">25%</p>
            <div className="rw__split" aria-hidden="true">
              <i />
            </div>
            <p className="rw__big">10%</p>
          </div>
          <p className="rw__d">{t('rw.refd')}</p>
        </article>
      </div>
    </section>
  );
}
