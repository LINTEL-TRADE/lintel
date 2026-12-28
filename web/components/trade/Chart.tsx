'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { AXIS_R, clampView, drawChart, type ChartLine, type ChartType, type ChartView, type Drawing, type Geo, type Ind, type Scale } from '@/lib/chartdraw';
import { heikin } from '@/lib/indicators';
import { RES, resSec, type Candle, type ResKey } from '@/lib/trade';

type Tool = 'none' | 'trend' | 'h' | 'fib' | 'measure';
const TYPES: [ChartType, Key][] = [
  ['candle', 'ch.candle'],
  ['hollow', 'ch.hollow'],
  ['heikin', 'ch.heikin'],
  ['line', 'ch.line'],
  ['area', 'ch.area'],
];
const INDS: [Ind, string][] = [
  ['ma', 'MA (7, 25, 99)'],
  ['ema', 'EMA (20, 50)'],
  ['boll', 'BOLL (20, 2)'],
  ['vwap', 'VWAP'],
  ['vol', 'Volume'],
  ['rsi', 'RSI (14)'],
  ['macd', 'MACD (12, 26, 9)'],
];
const ICON: Record<Tool | 'clear', string> = {
  none: 'M8 1v14M1 8h14',
  trend: 'M2 14 14 2M2 14h0M14 2h0',
  h: 'M1 8h14M3 5v6M13 5v6',
  fib: 'M1 3h14M1 6.5h10M1 9.5h12M1 13h14',
  measure: 'M2 13 13 2M2 9v4h4M9 2h4v4',
  clear: 'M3 4h10M6 4V2.5h4V4M4.5 4l.7 9.5h5.6l.7-9.5',
};
const read = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const start = (w: number): ChartView => ({ count: Math.round(Math.max(36, Math.min(140, (w - AXIS_R) / 8))), offset: -4 });

/** Grafik lengkap: kerangka waktu, jenis grafik, indikator, alat gambar, skala log/%. */
export function Chart({ base, last, dp, lines }: { base: string; last: number | null; dp: number; lines: ChartLine[] }) {
  const { t } = useLang();
  const [res, setRes] = useState<ResKey>('15');
  const [type, setType] = useState<ChartType>('candle');
  const [ind, setInd] = useState<Ind[]>(['vol', 'ma']);
  const [scale, setScale] = useState<Scale>('lin');
  const [tool, setTool] = useState<Tool>('none');
  const [menu, setMenu] = useState<'type' | 'ind' | null>(null);
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [empty, setEmpty] = useState(true);
  const root = useRef<HTMLDivElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const ember = useRef<HTMLElement | null>(null);
  const clock = useRef<HTMLSpanElement | null>(null);
  const data = useRef<Candle[]>([]);
  const view = useRef<ChartView>(start(800));
  const cross = useRef<{ x: number; y: number } | null>(null);
  const geo = useRef<Geo | null>(null);
  const draft = useRef<Drawing | null>(null);
  const measure = useRef<Drawing | null>(null);
  const props = useRef({ last, dp, lines, sec: resSec('15'), type, ind, scale, drawings });
  const raf = useRef(0);
  const font = useRef('');

  // Pilihan grafik diingat di browser.
  useEffect(() => {
    const s = read<{ res?: ResKey; type?: ChartType; ind?: Ind[]; scale?: Scale }>('lintel.chart', {});
    if (s.res && RES.some((r) => r.k === s.res)) setRes(s.res);
    if (s.type) setType(s.type);
    if (s.ind) setInd(s.ind);
    if (s.scale) setScale(s.scale);
  }, []);
  useEffect(() => write('lintel.chart', { res, type, ind, scale }), [res, type, ind, scale]);
  useEffect(() => setDrawings(read<Drawing[]>(`lintel.draw.${base}`, [])), [base]);

  const draw = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const c = cv.current;
      const ctx = c?.getContext('2d');
      if (!c || !ctx || !c.width) return;
      const dpr = c.width / c.clientWidth || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const p = props.current;
      const mono = (font.current ||= getComputedStyle(c).getPropertyValue('--font-mono') || 'monospace');
      const src = data.current;
      const bars = p.type === 'heikin' ? heikin(src) : src;
      const shown = [...p.drawings, ...(measure.current ? [measure.current] : [])];
      const at = drawChart(ctx, c.clientWidth, c.clientHeight, bars, view.current, cross.current, p.lines, {
        mono,
        dp: p.dp,
        sec: p.sec,
        last: p.last,
        type: p.type,
        ind: p.ind,
        scale: p.scale,
        drawings: shown,
        draft: draft.current,
        src,
      });
      geo.current = at.geo;
      const e = ember.current;
      if (e) {
        e.style.opacity = at.show ? '1' : '0';
        e.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
      }
    });
  }, []);

  useEffect(() => {
    props.current = { last, dp, lines, sec: resSec(res), type, ind, scale, drawings };
    const arr = data.current;
    const n = arr.length;
    if (n && last) {
      const sec = resSec(res) * 1000;
      const lc = arr[n - 1];
      const now = Date.now();
      if (res !== '1M' && now >= lc.t + sec) {
        arr.push({ t: lc.t + sec * Math.floor((now - lc.t) / sec), o: lc.c, h: Math.max(lc.c, last), l: Math.min(lc.c, last), c: last, v: 0 });
      } else {
        lc.c = last;
        lc.h = Math.max(lc.h, last);
        lc.l = Math.min(lc.l, last);
      }
    }
    draw();
  }, [last, dp, lines, res, type, ind, scale, drawings, draw]);

  useEffect(() => {
    let stop = false;
    const load = async (reset: boolean) => {
      try {
        const r = await fetch(`/api/candles?s=${base}&r=${res}`, { cache: 'no-store' });
        const j: { candles: Candle[] } = await r.json();
        if (stop) return;
        data.current = j.candles ?? [];
        if (reset) view.current = start(cv.current?.clientWidth || 800);
        setEmpty(!data.current.length);
        draw();
      } catch {}
    };
    data.current = [];
    setEmpty(true);
    draw();
    load(true);
    const id = setInterval(() => !document.hidden && load(false), 60000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [base, res, draw]);

  useEffect(() => {
    const c = cv.current;
    const b = box.current;
    if (!c || !b) return;
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(b.clientWidth * dpr);
      c.height = Math.round(b.clientHeight * dpr);
      draw();
    });
    ro.observe(b);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = view.current;
      view.current = clampView({ ...v, count: v.count * (e.deltaY > 0 ? 1.12 : 1 / 1.12) }, data.current.length);
      draw();
    };
    c.addEventListener('wheel', wheel, { passive: false });
    const tickClock = () => {
      const d = new Date();
      if (clock.current) clock.current.textContent = d.toISOString().slice(11, 19);
    };
    tickClock();
    const id = setInterval(tickClock, 1000);
    return () => {
      ro.disconnect();
      c.removeEventListener('wheel', wheel);
      clearInterval(id);
    };
  }, [draw]);

  useEffect(() => {
    if (!menu) return;
    const off = (e: PointerEvent) => !(e.target as HTMLElement).closest('.ch__dd') && setMenu(null);
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [menu]);

  const saveDraw = (next: Drawing[]) => {
    setDrawings(next);
    write(`lintel.draw.${base}`, next);
  };
  const drag = useRef<{ x: number; off: number } | null>(null);
  const at = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pt = (x: number, y: number) => (geo.current?.ok ? { t: geo.current.tOf(x), p: geo.current.pOf(y) } : null);
  const id = () => Math.random().toString(36).slice(2, 9);
  const toggleInd = (k: Ind) => setInd((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  const typeName = TYPES.find(([k]) => k === type)![1];

  const icon = (d: string) => (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <div className="ch" ref={root}>
      <div className="ch__bar">
        <div className="ch__tf" role="group">
          {RES.map((r) => (
            <button key={r.k} type="button" aria-pressed={res === r.k} onClick={() => setRes(r.k)}>
              {r.label}
            </button>
          ))}
        </div>
        <i className="ch__sep" />
        <div className="ch__dd">
          <button type="button" aria-expanded={menu === 'type'} onClick={() => setMenu(menu === 'type' ? null : 'type')} title={t('ch.type')}>
            {icon('M4 2v12M4 5h-1.5v6H4M10 3v10M10 5h1.5v5H10')}
            <span>{t(typeName)}</span>
          </button>
          {menu === 'type' && (
            <div className="ch__menu" role="menu">
              {TYPES.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="menuitemradio"
                  aria-checked={type === k}
                  onClick={() => {
                    setType(k);
                    setMenu(null);
                  }}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="ch__dd">
          <button type="button" aria-expanded={menu === 'ind'} onClick={() => setMenu(menu === 'ind' ? null : 'ind')}>
            {icon('M1 12 5 7l3 3 7-8')}
            <span>
              {t('ch.ind')}
              {ind.length ? <em className="num">{ind.length}</em> : null}
            </span>
          </button>
          {menu === 'ind' && (
            <div className="ch__menu" role="menu">
              {INDS.map(([k, label]) => (
                <button key={k} type="button" role="menuitemcheckbox" aria-checked={ind.includes(k)} onClick={() => toggleInd(k)}>
                  <i aria-hidden="true" />
                  {k === 'vol' ? t('ch.vol') : label}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className="ch__full"
          title={t('ch.full')}
          aria-label={t('ch.full')}
          onClick={() => {
            const el = root.current?.closest('.tp') ?? root.current;
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            else el?.requestFullscreen?.().catch(() => {});
          }}
        >
          {icon('M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4')}
        </button>
      </div>

      <div className="ch__main">
        <div className="ch__tools" role="toolbar" aria-label="Drawing tools">
          {(['none', 'trend', 'h', 'fib', 'measure'] as Tool[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tool === k}
              title={t(k === 'none' ? 'ch.cross' : k === 'h' ? 'ch.hline' : (`ch.${k}` as Key))}
              aria-label={t(k === 'none' ? 'ch.cross' : k === 'h' ? 'ch.hline' : (`ch.${k}` as Key))}
              onClick={() => setTool(k)}
            >
              {icon(ICON[k])}
            </button>
          ))}
          <i className="ch__sep" />
          <button
            type="button"
            title={t('ch.clear')}
            aria-label={t('ch.clear')}
            onClick={() => {
              measure.current = null;
              saveDraw([]);
            }}
          >
            {icon(ICON.clear)}
          </button>
        </div>
        <div className="ch__box" ref={box} data-tool={tool}>
          <canvas
            ref={cv}
            className="ch__cv"
            aria-label={`${base} ${t('tr.chart')}`}
            role="img"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const { x, y } = at(e);
              const p = pt(x, y);
              if (tool === 'h' && p) {
                saveDraw([...drawings, { id: id(), kind: 'h', a: p }]);
                setTool('none');
                return;
              }
              if (tool !== 'none' && p) {
                draft.current = { id: id(), kind: tool as Drawing['kind'], a: p, b: p };
                if (tool === 'measure') measure.current = null;
                return;
              }
              measure.current = null;
              drag.current = { x: e.clientX, off: view.current.offset };
            }}
            onPointerMove={(e) => {
              const { x, y } = at(e);
              const d = draft.current;
              if (d) {
                const p = pt(x, y);
                if (p) draft.current = { ...d, b: p };
              } else if (drag.current && cv.current) {
                const cw = (cv.current.clientWidth - AXIS_R) / view.current.count;
                view.current = clampView({ ...view.current, offset: drag.current.off + (e.clientX - drag.current.x) / cw }, data.current.length);
                cross.current = null;
              } else if (e.pointerType === 'mouse') cross.current = { x, y };
              draw();
            }}
            onPointerUp={() => {
              const d = draft.current;
              if (d) {
                draft.current = null;
                if (d.kind === 'measure') measure.current = d;
                else saveDraw([...drawings, d]);
                setTool('none');
                draw();
              }
              drag.current = null;
            }}
            onPointerCancel={() => {
              draft.current = null;
              drag.current = null;
            }}
            onPointerLeave={() => {
              cross.current = null;
              draw();
            }}
            onDoubleClick={() => {
              view.current = start(cv.current?.clientWidth || 800);
              draw();
            }}
          />
          <i className="ch__ember" ref={ember} aria-hidden="true" />
          {empty && <span className="ch__wait" aria-hidden="true" />}
        </div>
      </div>

      <div className="ch__foot">
        <span className="num">
          <span ref={clock} /> {t('ch.utc')}
        </span>
        <div className="ch__scale" role="group">
          {(['pct', 'log'] as Scale[]).map((s) => (
            <button key={s} type="button" aria-pressed={scale === s} onClick={() => setScale(scale === s ? 'lin' : s)}>
              {s === 'pct' ? '%' : 'log'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              view.current = start(cv.current?.clientWidth || 800);
              draw();
            }}
          >
            {t('ch.auto')}
          </button>
        </div>
      </div>
    </div>
  );
}
