'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { WalletProvider } from '@/lib/wallet';
import { OrderlyProvider, useOrderly } from '@/lib/orderly/useOrderly';
import { baseOf } from '@/lib/orderly/trade';
import type { ChartLine } from '@/lib/chartdraw';
import { decimals, fmtFixed, type MarketDetail } from '@/lib/trade';
import { posLiq, usePractice, type Ctx, type Infos } from '@/lib/practice';
import { useAlertWatch } from '@/lib/useAlertWatch';
import { setMode, useMode } from '@/lib/mode';
import { useRefCapture } from '@/lib/ref';
import { toast } from '@/lib/toast';
import { usePracticeEngine, usePrices } from '@/lib/usePractice';
import { AccountCard } from './Account';
import { Book } from './Book';
import { ChartPanel } from './ChartPanel';
import { Deposit } from './Deposit';
import { FavRail } from './FavRail';
import { MarketBar } from './MarketBar';
import { Positions, type ShareData } from './Positions';
import { TnPositions } from './TnPositions';
import { ShareCard } from './ShareCard';
import { Ticket } from './Ticket';
import { Toasts } from './Toasts';
import { TopBar } from './TopBar';
import { WalletModal } from './WalletUI';

/** Buku order + transaksi + info pasar, diambil tiap detik selama tab terlihat. */
function useMarket(base: string): { d: MarketDetail | null; ms: number; ok: boolean } {
  const [d, setD] = useState<MarketDetail | null>(null);
  const [net, setNet] = useState({ ms: 0, ok: true });
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setD(null);
    const tick = async () => {
      if (!document.hidden) {
        const t0 = performance.now();
        try {
          const r = await fetch(`/api/market?s=${base}`, { cache: 'no-store' });
          if (r.ok) {
            const j: MarketDetail = await r.json();
            if (!stop && j.s === base) setD(j);
          }
          if (!stop) setNet({ ms: Math.round(performance.now() - t0), ok: r.ok });
        } catch {
          if (!stop) setNet((n) => ({ ...n, ok: false }));
        }
      }
      if (!stop) timer = setTimeout(tick, 1000);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [base]);
  return { d, ...net };
}

/** Aturan semua pasar, sekali muat. */
export function useInfos(): Infos {
  const [infos, setInfos] = useState<Infos>({});
  useEffect(() => {
    fetch('/api/info')
      .then((r) => (r.ok ? r.json() : {}))
      .then(setInfos)
      .catch(() => {});
  }, []);
  return infos;
}

function Status({ ms, ok }: { ms: number; ok: boolean }) {
  const { t } = useLang();
  const live = useLive();
  return (
    <footer className="st2">
      <span className="st2__live" data-ok={ok ? '1' : '0'}>
        <i aria-hidden="true" />
        {t(ok ? 'st.ok' : 'st.slow')}
        {ok && ms ? <em className="num">{t('st.ms', { n: ms })}</em> : null}
      </span>
      <span>{t('tr.live')}</span>
      <span className="num">
        {t('tr.block')} {live?.block ? live.block.toLocaleString('en-US') : '—'}
      </span>
      <span className="st2__built">
        <img src="/logos/order.png" alt="" width={14} height={14} />
        {t('ft.built')}
      </span>
      <span className="st2__risk">{t('ft.risk')}</span>
    </footer>
  );
}

export function TradeApp({ initial }: { initial: string }) {
  return (
    <WalletProvider>
      <OrderlyProvider>
        <TradeInner initial={initial} />
      </OrderlyProvider>
    </WalletProvider>
  );
}

function TradeInner({ initial }: { initial: string }) {
  const { t } = useLang();
  const mode = useMode();
  const o = useOrderly();
  const [base, setBase] = useState(initial);
  const { d, ms, ok } = useMarket(base);
  const infos = useInfos();
  const info = infos[base] ?? null;
  const st = usePractice();
  const { px, rates } = usePrices(d);
  const [preview, setPreview] = useState<ChartLine[]>([]);
  const [pick, setPick] = useState<{ p: number; n: number } | null>(null);
  const [side, setSide] = useState<1 | -1>(1);
  const [view, setView] = useState<'chart' | 'book'>('chart');
  const [bookTab, setBookTab] = useState<'book' | 'trades' | 'liqs'>('book');
  const [dep, setDep] = useState(false);
  // Datang dari Swap/Bridge (?deposit=1): buka jendela setor dalam mode Live.
  useEffect(() => {
    if (new URLSearchParams(location.search).get('deposit') === '1') {
      setMode('live');
      setDep(true);
    }
  }, []);
  const [share, setShare] = useState<ShareData | null>(null);
  const ticket = useRef<HTMLElement | null>(null);

  const tick = info?.tick ?? (d && d.mark < 1 ? 0.0001 : 0.01);
  const dp = decimals(tick);
  const qdp = decimals(info?.step ?? 0.0001);

  usePracticeEngine(px, rates, infos, d);

  useAlertWatch(px);
  useRefCapture();

  const latest = useRef({ px, rates, infos, d });
  useEffect(() => {
    latest.current = { px, rates, infos, d };
  }, [px, rates, infos, d]);
  const ctx = useCallback((): Ctx => {
    const l = latest.current;
    return { px: l.px, rates: l.rates, infos: l.infos, book: l.d ? { s: l.d.s, asks: l.d.asks, bids: l.d.bids } : null, now: Date.now() };
  }, []);

  // Garis di grafik: rencana order + posisi dan order latihan yang sudah ada di pasar ini.
  const lines = useMemo<ChartLine[]>(() => {
    if (mode === 'live') {
      const out = [...preview];
      const p = o.data.pos?.rows.find((r) => baseOf(r.symbol) === base && r.position_qty !== 0);
      if (p) {
        out.push({ price: p.average_open_price, label: `${t(p.position_qty > 0 ? 'tr.long' : 'tr.short')} ${Math.abs(p.position_qty)}`, color: p.position_qty > 0 ? '#26c281' : '#f6465d' });
        if (p.est_liq_price) out.push({ price: p.est_liq_price, label: t('tr.lLiq'), color: '#ff5b1f' });
      }
      for (const x of o.data.orders) if (baseOf(x.symbol) === base && x.price) out.push({ price: x.price, label: t('w.limit'), color: '#ffb36b' });
      return out;
    }
    if (!st.on) return preview;
    const out = [...preview];
    const p = st.pos.find((x) => x.s === base);
    if (p) {
      const q = p.qty >= 1 ? p.qty.toFixed(2) : p.qty.toPrecision(3);
      out.push({ price: p.entry, label: `${t(p.side === 1 ? 'tr.long' : 'tr.short')} ${q}`, color: p.side === 1 ? '#7ddba3' : '#ff7361' });
      const lq = posLiq(st, p, px, infos);
      if (lq) out.push({ price: lq, label: t('tr.lLiq'), color: '#ff5b1f' });
      if (p.tp) out.push({ price: p.tp, label: t('tr.lTp'), color: '#7ddba3' });
      if (p.sl) out.push({ price: p.sl, label: t('tr.lSl'), color: '#ff7361' });
    }
    for (const o of st.ord) {
      if (o.s !== base) continue;
      const price = o.price ?? o.trigger;
      if (price) out.push({ price, label: o.type === 'limit' ? t('w.limit') : t('w.stop'), color: '#ffb36b' });
    }
    return out;
  }, [preview, st, base, px, infos, t, mode, o.data]);

  const choose = useCallback((s: string) => {
    setBase(s);
    setPreview([]);
    try {
      window.history.replaceState(null, '', `/trade?s=${s}`);
    } catch {}
  }, []);

  useEffect(() => {
    if (d?.mark) document.title = `${d.mark.toLocaleString('en-US')} · ${base}-PERP · LINTEL`;
  }, [d?.mark, base]);

  const closeDep = useCallback(() => setDep(false), []);
  const closeShare = useCallback(() => setShare(null), []);

  return (
    <>
      <div className="tr" data-view={view}>
        <TopBar />
        <FavRail base={base} onPick={choose} />
        <div className="tr__grid">
          <section className="tp tp--head">
            <MarketBar base={base} d={d} dp={dp} tick={tick} onPick={choose} />
          </section>
          <div className="tr__views" role="tablist">
            {(['chart', 'book'] as const).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}>
                {t(v === 'chart' ? 'tr.chart' : 'tr.book')}
              </button>
            ))}
          </div>
          <section className="tp tp--book">
            <Book d={d} dp={dp} qdp={qdp} tick={tick} tab={bookTab} onTab={setBookTab} onPrice={(p) => setPick((x) => ({ p, n: (x?.n ?? 0) + 1 }))} />
          </section>
          <section className="tp tp--chart">
            <ChartPanel base={base} d={d} info={info} lines={lines} />
          </section>
          <aside className="tp tp--ticket" ref={ticket}>
            <Ticket base={base} d={d} infos={infos} px={px} ctx={ctx} side={side} setSide={setSide} pick={pick} onLines={setPreview} onDeposit={() => setDep(true)} />
          </aside>
          <section className="tp tp--acct">
            {mode === 'live' ? <TnPositions infos={infos} /> : <Positions px={px} infos={infos} ctx={ctx} onShare={setShare} />}
          </section>
          <aside className="tp tp--acc2">
            <AccountCard px={px} infos={infos} onDeposit={() => setDep(true)} />
          </aside>
        </div>
        <Status ms={ms} ok={ok} />
        <div className="tr__dock">
          {([1, -1] as const).map((s) => (
            <button
              key={s}
              type="button"
              data-k={s === 1 ? 'long' : 'short'}
              onClick={() => {
                setSide(s);
                ticket.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              {t(s === 1 ? 'tr.long' : 'tr.short')}
            </button>
          ))}
        </div>
        <WalletModal />
        <Deposit open={dep} onClose={closeDep} okb={px.OKB ?? 0} />
        <ShareCard data={share} onClose={closeShare} />
        <Toasts />
      </div>
    </>
  );
}
