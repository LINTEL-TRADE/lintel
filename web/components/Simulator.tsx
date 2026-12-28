'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useOnScreen, useReducedMotion, useReveal } from '@/lib/hooks';
import { drawSim, type SimState } from '@/lib/simdraw';
import { fmtPct, fmtPrice, fmtUsd } from '@/lib/format';

const LEVS = [2, 5, 10, 20];
const MARGIN = 100;
const SWEEP = 9000;
const HOLD = 1800;

export function Simulator() {
  const { t } = useLang();
  const reveal = useReveal<HTMLElement>();
  const [boxRef, on] = useOnScreen<HTMLDivElement>('160px');
  const reduced = useReducedMotion();
  const [side, setSide] = useState<1 | -1>(1);
  const [lev, setLev] = useState(10);
  const [data, setData] = useState<number[] | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const st = useRef<SimState>({ side: 1, lev: 10, pos: 0, hover: false, clock: 0, lo: 0, hi: 0, init: false });
  const oEntry = useRef<HTMLSpanElement | null>(null);
  const oMark = useRef<HTMLSpanElement | null>(null);
  const oPnl = useRef<HTMLSpanElement | null>(null);
  const oPct = useRef<HTMLSpanElement | null>(null);
  const oLiq = useRef<HTMLSpanElement | null>(null);
  const oBox = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    st.current.side = side;
    st.current.lev = lev;
  }, [side, lev]);

  useEffect(() => {
    if (!on || data) return;
    let dead = false;
    fetch('/api/kline')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!dead && j?.c?.length > 8) setData(j.c);
      })
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, [on, data]);

  useEffect(() => {
    const c = cv.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !data || !on) return;
    const s = st.current;
    const font = getComputedStyle(c).fontFamily;
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    const seen = { mark: '', pnl: '', pct: '', liq: '', sign: '', dead: '' };
    if (reduced && !s.init) s.pos = 1;

    const size = () => {
      const r = c.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const put = (el: HTMLElement | null, key: keyof typeof seen, v: string) => {
      if (el && seen[key] !== v) {
        seen[key] = v;
        el.textContent = v;
      }
    };
    const frame = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      if (!s.hover && !reduced) {
        s.clock = (s.clock + dt) % (SWEEP + HOLD);
        s.pos = Math.min(s.clock / SWEEP, 1);
      }
      const r = drawSim(ctx, w, h, data, s, reduced ? 1e6 : dt, font);
      const pnl = r.dead ? -MARGIN : s.side * (r.mark / data[0] - 1) * s.lev * MARGIN;
      put(oMark.current, 'mark', fmtPrice(r.mark));
      put(oPnl.current, 'pnl', fmtUsd(pnl));
      put(oPct.current, 'pct', fmtPct(pnl, 1));
      put(oLiq.current, 'liq', fmtPrice(r.liq));
      const sign = pnl >= 0 ? 'up' : 'down';
      if (oBox.current && (seen.sign !== sign || seen.dead !== String(r.dead))) {
        seen.sign = sign;
        seen.dead = String(r.dead);
        oBox.current.dataset.sign = sign;
        oBox.current.dataset.dead = r.dead ? '1' : '0';
      }
      raf = requestAnimationFrame(frame);
    };

    size();
    if (oEntry.current) oEntry.current.textContent = fmtPrice(data[0]);
    const ro = new ResizeObserver(size);
    ro.observe(c);
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    vis();
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, [data, on, reduced]);

  const scrub = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const s = st.current;
    s.hover = true;
    s.pos = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width - 84)));
  };
  const release = () => {
    const s = st.current;
    s.hover = false;
    s.clock = s.pos * SWEEP;
  };

  return (
    <section className="sim" ref={reveal}>
      <div className="sim__left">
        <h2 className="display rv">
          {t('sim.a')}
          <br />
          {t('sim.b')}
        </h2>
        <div className="sim__ctl rv rv--b">
          <div className="sim__side" role="group">
            <button type="button" data-side="long" aria-pressed={side === 1} onClick={() => setSide(1)}>
              {t('sim.long')}
            </button>
            <button type="button" data-side="short" aria-pressed={side === -1} onClick={() => setSide(-1)}>
              {t('sim.short')}
            </button>
          </div>
          <div className="sim__lev" role="group" aria-label={t('sim.lev')}>
            {LEVS.map((x) => (
              <button key={x} type="button" aria-pressed={lev === x} onClick={() => setLev(x)}>
                {x}x
              </button>
            ))}
          </div>
        </div>
        <div className="sim__out rv rv--b" ref={oBox} data-sign="up" data-dead="0">
          <p className="sim__k">
            {t('sim.pnl')}
            <em>{t('sim.dead')}</em>
          </p>
          <p className="sim__pnl">
            <span className="num" ref={oPnl}>
              —
            </span>
            <span className="num sim__pct" ref={oPct} />
          </p>
          <dl className="sim__stats">
            <div>
              <dt>{t('sim.entry')}</dt>
              <dd className="num" ref={oEntry}>
                —
              </dd>
            </div>
            <div>
              <dt>{t('sim.mark')}</dt>
              <dd className="num" ref={oMark}>
                —
              </dd>
            </div>
            <div>
              <dt>{t('sim.liq')}</dt>
              <dd className="num sim__liq" ref={oLiq}>
                —
              </dd>
            </div>
          </dl>
        </div>
        <p className="sim__note rv rv--b">{t('sim.note')}</p>
      </div>
      <div className="sim__chart" ref={boxRef}>
        <canvas ref={cv} onPointerMove={scrub} onPointerDown={scrub} onPointerLeave={release} onPointerCancel={release} />
      </div>
    </section>
  );
}
