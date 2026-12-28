'use client';

/*
 * "Deposit. Trade. Withdraw." sebagai satu mesin yang bercerita sendiri.
 * Tiga langkah berputar (masing-masing STEP ms) dan selaras dengan kata judul yang menyala.
 *
 * Linimasa per langkah (choreograph):
 *  Deposit   0 ms    kata menyala + garis progres mulai (linear, satu langkah penuh)
 *            200 ms  5 koin berangkat dari dompet, jeda menyusut 170/140/110/80 ms (gelombang, bukan antrean)
 *                    tiap koin berangkat: saldo dompet turun; tiap koin tiba: saldo vault naik + logo X Layer berdenyut
 *            koin terakhir tiba: kilau lewat di kartu vault + blok X Layer terbaru diberi tanda centang
 *  Trade     150 ms  paket order mengalir vault -> order book; 900 ms isian (fill) kembali
 *                    kartu posisi muncul (masuk 300 ms ease-out), PnL mengikuti harga transaksi asli
 *  Withdraw  200 ms  koin kembali lewat jalur bawah; saldo vault turun, saldo dompet naik
 * Diam: judul, label, strip logo (hanya opasitas yang berubah), kartu node itu sendiri.
 * Reduced motion: tidak berputar sendiri, tidak ada koin bergerak; klik kata langsung ke keadaan akhir.
 */

import { useEffect, useRef, useState } from 'react';
import { useLang, type Key } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useOnScreen, useReducedMotion, useReveal } from '@/lib/hooks';
import { fmtPrice, fmtUsdCompact } from '@/lib/format';
import { XLAYER_LOGO, type Trade } from '@/lib/markets';
import { Coin } from './Coin';
import { Price } from './Price';

const STEP = 3800;
const AMOUNT = 1000;
const LEV = 10;
const PARTS = 5;
const GAPS = [0, 170, 310, 420, 500];
const TRAVEL = 1150;
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

const WALLETS = [
  { n: 'MetaMask', src: '/logos/metamask.svg' },
  { n: 'OKX Wallet', src: '/logos/okx.svg' },
  { n: 'Rabby', src: '/logos/rabby.svg' },
  { n: 'WalletConnect', src: '/logos/walletconnect.svg' },
];
// w = bobot jaminan di Orderly (USDC 100%, USDG 98%, OKB 75%).
const TOKENS = [
  { n: 'USDC', src: '/logos/usdc.svg', w: 1 },
  { n: 'USDG', src: '/logos/usdg.svg', w: 0.98 },
  { n: 'OKB', src: '/logos/okb.png', w: 0.75 },
];
const INFRA = [
  { n: 'X Layer', src: XLAYER_LOGO },
  { n: 'Orderly', src: '/logos/order.png' },
];

const money = (n: number) =>
  `$${(Math.abs(n) < 0.005 ? 0 : n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signed = (n: number) => `${n < 0 ? '−' : '+'}${money(Math.abs(n))}`;

type Counter = { set(v: number): void; to(v: number, ms?: number): void; target(): number; stop(): void };

/** Angka saldo yang bergulir lewat ref (tanpa render ulang per frame). */
function counter(el: () => HTMLElement | null): Counter {
  let shown = 0;
  let tgt = 0;
  let raf = 0;
  const show = (v: number) => {
    shown = v;
    const e = el();
    if (e) e.textContent = money(v);
  };
  return {
    set(v) {
      cancelAnimationFrame(raf);
      tgt = v;
      show(v);
    },
    to(v, ms = 320) {
      cancelAnimationFrame(raf);
      const from = shown;
      const t0 = performance.now();
      tgt = v;
      const f = (now: number) => {
        const k = Math.min(1, (now - t0) / ms);
        show(from + (v - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) raf = requestAnimationFrame(f);
      };
      raf = requestAnimationFrame(f);
    },
    target: () => tgt,
    stop: () => cancelAnimationFrame(raf),
  };
}

/** Gerak lurus di dalam jalur; arah sumbu dibaca dari bentuk jalurnya (mendatar atau tegak). */
function travel(el: HTMLElement, lane: HTMLElement, back: boolean, ms = TRAVEL): Animation {
  const vert = lane.clientHeight > lane.clientWidth;
  const size = vert ? el.offsetHeight : el.offsetWidth;
  const d = (vert ? lane.clientHeight : lane.clientWidth) - size;
  const at = (v: number) => (vert ? `translate3d(0,${v}px,0)` : `translate3d(${v}px,0,0)`);
  const [a, b] = back ? [d, 0] : [0, d];
  return el.animate(
    [
      { transform: at(a), opacity: 0 },
      { opacity: 1, offset: 0.16 },
      { opacity: 1, offset: 0.84 },
      { transform: at(b), opacity: 0 },
    ],
    { duration: ms, easing: EASE_IN_OUT, fill: 'both' },
  );
}

function bump(el: HTMLElement | null) {
  el?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], {
    duration: 260,
    easing: EASE_OUT,
  });
}

function useVisible(): boolean {
  const [v, setV] = useState(true);
  useEffect(() => {
    const f = () => setV(!document.hidden);
    f();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return v;
}

type Tape = { trades: Trade[]; mark: number | null };

/** Transaksi asli + harga mark BTC dari Orderly, diambil ulang tiap 1,5 detik selama bagian ini terlihat. */
function useTrades(active: boolean): Tape {
  const [tr, setTr] = useState<Tape>({ trades: [], mark: null });
  useEffect(() => {
    if (!active) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const r = await fetch('/api/trades', { cache: 'no-store' });
        if (r.ok) {
          const j: Tape = await r.json();
          if (!stop && (j.trades?.length || j.mark)) setTr(j);
        }
      } catch {}
      if (!stop) timer = setTimeout(tick, 1500);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [active]);
  return tr;
}

/** Nomor blok X Layer asli, dikeluarkan satu per satu supaya terlihat mengalir. */
function useBlocks(latest: number | null | undefined, animate: boolean): number[] {
  const [list, setList] = useState<number[]>([]);
  const queue = useRef<number[]>([]);
  const last = useRef(0);
  useEffect(() => {
    if (!latest) return;
    if (!last.current) {
      last.current = latest;
      setList(Array.from({ length: 6 }, (_, i) => latest - i));
      return;
    }
    for (let n = last.current + 1; n <= latest; n++) queue.current.push(n);
    queue.current = queue.current.slice(-8);
    last.current = Math.max(last.current, latest);
    if (!animate && queue.current.length) {
      const ns = queue.current.splice(0).reverse();
      setList((l) => [...ns, ...l].slice(0, 6));
    }
  }, [latest, animate]);
  useEffect(() => {
    if (!animate) return;
    const id = setInterval(() => {
      const n = queue.current.shift();
      if (n) setList((l) => [n, ...l].slice(0, 6));
    }, 650);
    return () => clearInterval(id);
  }, [animate]);
  return list;
}

function writePos(entryEl: HTMLElement | null, pnlEl: HTMLElement | null, entry: number, pnl: number) {
  if (entryEl) entryEl.textContent = entry ? fmtPrice(entry) : '—';
  if (pnlEl) {
    pnlEl.textContent = signed(pnl);
    pnlEl.dataset.sign = pnl < 0 ? '-' : '+';
  }
}

export function FlowLive() {
  const { t } = useLang();
  const live = useLive();
  const reveal = useReveal<HTMLElement>();
  const [stageRef, on] = useOnScreen<HTMLDivElement>();
  const reduced = useReducedMotion();
  const visible = useVisible();
  const active = on && visible;
  const animate = active && !reduced;

  const [step, setStep] = useState(0);
  const [loop, setLoop] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [incl, setIncl] = useState<number | null>(null);

  const { trades, mark: btcMark } = useTrades(active);
  const blocks = useBlocks(live?.block, animate);

  const walletBal = useRef<HTMLSpanElement | null>(null);
  const vaultBal = useRef<HTMLSpanElement | null>(null);
  const walletLogo = useRef<HTMLDivElement | null>(null);
  const vaultLogo = useRef<HTMLImageElement | null>(null);
  const sheen = useRef<HTMLElement | null>(null);
  const depLane = useRef<HTMLDivElement | null>(null);
  const wdLane = useRef<HTMLDivElement | null>(null);
  const ordLane = useRef<HTMLDivElement | null>(null);
  const fillLane = useRef<HTMLDivElement | null>(null);
  const entryEl = useRef<HTMLElement | null>(null);
  const pnlEl = useRef<HTMLElement | null>(null);

  const wc = useRef<Counter | null>(null);
  const vc = useRef<Counter | null>(null);
  const blocksRef = useRef<number[]>([]);
  const mark = useRef(0);
  const entry = useRef(0);
  const pnl = useRef(0);
  const notional = useRef(AMOUNT * LEV);

  const wallet = WALLETS[loop % WALLETS.length];
  const token = TOKENS[loop % TOKENS.length];
  const btc = btcMark ?? live?.markets.find((m) => m.s === 'BTC')?.p;

  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  // Harga asli terbaru -> PnL posisi contoh selama langkah Trade.
  useEffect(() => {
    if (btc) mark.current = btc;
    if (step !== 1 || !btc) return;
    if (!entry.current) entry.current = btc;
    pnl.current = (notional.current * (btc - entry.current)) / entry.current;
    writePos(entryEl.current, pnlEl.current, entry.current, pnl.current);
  }, [btc, step]);

  // Mesin langkah: atur keadaan awal, jalankan gerak, lalu maju ke langkah berikutnya.
  useEffect(() => {
    const W = (wc.current ??= counter(() => walletBal.current));
    const V = (vc.current ??= counter(() => vaultBal.current));
    const tok = TOKENS[loop % TOKENS.length];
    const anims: Animation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const movers = (lane: HTMLElement | null) => (lane ? Array.from(lane.querySelectorAll<HTMLElement>('.fx__mv')) : []);

    if (step === 0) pnl.current = 0;
    if (step === 1) {
      entry.current = mark.current;
      pnl.current = 0;
      notional.current = AMOUNT * tok.w * LEV;
      writePos(entryEl.current, pnlEl.current, entry.current, 0);
    }
    const back = AMOUNT + pnl.current;

    if (!animate) {
      // Di luar layar: keadaan awal. Reduced motion: langsung keadaan akhir langkah.
      if (step === 0) {
        W.set(reduced ? 0 : AMOUNT);
        V.set(reduced ? AMOUNT : 0);
      }
      if (step === 1) {
        W.set(0);
        V.set(AMOUNT);
      }
      if (step === 2) {
        W.set(reduced ? back : 0);
        V.set(reduced ? 0 : back);
      }
      return;
    }

    if (step === 0) {
      W.set(AMOUNT);
      V.set(0);
      const lane = depLane.current;
      const cs = movers(lane);
      cs.forEach((c, i) =>
        later(200 + GAPS[i], () => {
          W.to(AMOUNT - (AMOUNT / PARTS) * (i + 1), 260);
          const a = travel(c, lane!, false);
          anims.push(a);
          a.onfinish = () => {
            V.to(V.target() + AMOUNT / PARTS, 260);
            bump(vaultLogo.current);
            if (i === cs.length - 1) {
              sheen.current?.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], {
                duration: 900,
                easing: EASE_IN_OUT,
              });
              setIncl(blocksRef.current[0] ?? null);
            }
          };
        }),
      );
    }

    if (step === 1) {
      W.set(0);
      V.set(AMOUNT);
      movers(ordLane.current).forEach((c, i) =>
        later(150 + [0, 240, 420, 560][i], () => anims.push(travel(c, ordLane.current!, false, 900))),
      );
      movers(fillLane.current).forEach((c, i) =>
        later(1000 + [0, 200, 360, 480][i], () => anims.push(travel(c, fillLane.current!, true, 900))),
      );
    }

    if (step === 2) {
      W.set(0);
      V.set(back);
      const lane = wdLane.current;
      const cs = movers(lane);
      cs.forEach((c, i) =>
        later(200 + GAPS[i], () => {
          V.to(back - (back / PARTS) * (i + 1), 260);
          const a = travel(c, lane!, true);
          anims.push(a);
          a.onfinish = () => {
            W.to(W.target() + back / PARTS, 260);
            bump(walletLogo.current);
            if (i === cs.length - 1) setIncl(blocksRef.current[0] ?? null);
          };
        }),
      );
    }

    later(STEP, () => {
      if (step === 2) {
        setLoop((l) => l + 1);
        setStep(0);
      } else setStep(step + 1);
    });

    return () => {
      timers.forEach(clearTimeout);
      anims.forEach((a) => a.cancel());
      W.stop();
      V.stop();
    };
  }, [step, loop, nonce, animate, reduced]);

  const go = (i: number) => {
    setStep(i);
    setNonce((n) => n + 1);
  };

  // Garis harga dari transaksi BTC asli (lama -> baru).
  const ps = trades
    .filter((x) => x.m === 'BTC')
    .map((x) => x.p)
    .reverse();
  const lo = Math.min(...ps);
  const span = Math.max(...ps) - lo || 1;
  const ys = ps.map((p) => 44 - ((p - lo) / span) * 40);
  const pts = ps.length > 1 ? ys.map((y, i) => `${((i / (ps.length - 1)) * 200).toFixed(1)},${y.toFixed(1)}`).join(' ') : '';
  const dotY = ps.length > 1 ? ys[ys.length - 1] : null;

  const lit = new Set(step === 1 ? ['X Layer', 'Orderly'] : ['X Layer', wallet.n, token.n]);
  const dup = new Map<string, number>();
  const tape = trades.slice(0, 6).map((x) => {
    const k = `${x.m}-${x.t}-${x.p}-${x.q}`;
    const n = (dup.get(k) ?? 0) + 1;
    dup.set(k, n);
    return { ...x, k: `${k}-${n}` };
  });

  const lane = (
    ref: React.RefObject<HTMLDivElement | null>,
    back: boolean,
    tag: string,
    kind: 'coin' | 'pk' | 'fl',
    on: boolean,
  ) => (
    <div className={`fx__lane${back ? ' fx__lane--back' : ''}`} ref={ref} data-on={on ? '1' : '0'}>
      <span className="fx__tag">{tag}</span>
      {Array.from({ length: kind === 'coin' ? PARTS : 4 }, (_, i) =>
        kind === 'coin' ? (
          <span className="fx__mv fx__mv--coin" key={`${token.n}${i}`}>
            <Coin base={token.n} src={token.src} size={26} />
          </span>
        ) : (
          <i className={`fx__mv fx__mv--${kind}`} key={i} />
        ),
      )}
    </div>
  );

  return (
    <section className="fx" ref={reveal}>
      <div className="fx__head">
        <h2 className="display fx__h rv">
          {[0, 1, 2].map((i) => (
            <button key={i} type="button" className="fx__w" aria-pressed={step === i} onClick={() => go(i)}>
              {t(`fx.w${i}` as Key)}
              {step === i && animate && (
                <i className="fx__bar" key={`${loop}-${nonce}`} style={{ animationDuration: `${STEP}ms` }} aria-hidden="true" />
              )}
            </button>
          ))}
        </h2>
        <div className="fx__side rv rv--b">
          <p className="fx__cap">{t(`fx.c${step}` as Key)}</p>
          <p className="kicker">{t('fx.ex')}</p>
        </div>
      </div>

      <div className="fx__stage rv rv--b" ref={stageRef} data-step={step} data-run={animate ? '1' : '0'}>
        <div className="fx__node fx__node--wallet">
          <p className="fx__k">{t('fx.wallet')}</p>
          <div className="fx__mid">
            <div className="fx__wl" ref={walletLogo}>
              {WALLETS.map((w) => (
                <img key={w.n} src={w.src} width={64} height={64} alt={w === wallet ? w.n : ''} data-on={w === wallet ? '1' : '0'} />
              ))}
            </div>
            <p className="fx__name">{wallet.n}</p>
          </div>
          <p className="fx__bal num">
            <span ref={walletBal}>{money(AMOUNT)}</span>
          </p>
          <ul className="fx__coll">
            <li>
              <span className="coin coin--none" style={{ width: 18, height: 18 }} aria-hidden="true" />
              <span>USDT0</span>
            </li>
            {TOKENS.map((x) => (
              <li key={x.n} data-on={x.n === token.n ? '1' : '0'}>
                <Coin base={x.n} src={x.src} size={18} />
                <span>{x.n}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="fx__ch">
          {lane(depLane, false, t('fx.dep'), 'coin', step === 0)}
          {lane(wdLane, true, t('fx.wd'), 'coin', step === 2)}
        </div>

        <div className="fx__node fx__node--vault">
          <i className="fx__sheen" ref={sheen} aria-hidden="true" />
          <p className="fx__k">{t('fx.vault')}</p>
          <div className="fx__mid">
            <img className="fx__xl" ref={vaultLogo} src={XLAYER_LOGO} width={60} height={60} alt="X Layer" />
          </div>
          <p className="fx__bal num">
            <span ref={vaultBal}>{money(0)}</span>
          </p>
          <p className="fx__note">{t('fx.custody')}</p>
          <div className="fx__blocks">
            <p className="fx__k">{t('fx.blocks')}</p>
            <ol key={blocks[0] ?? 0}>
              {blocks.map((b) => (
                <li key={b} className="num" data-in={b === incl ? '1' : undefined}>
                  {b === incl && (
                    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                      <path d="M2 6.5l2.6 2.5L10 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    </svg>
                  )}
                  {b.toLocaleString('en-US')}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="fx__ch fx__ch--data">
          {lane(ordLane, false, t('fx.ord'), 'pk', step === 1)}
          {lane(fillLane, true, t('fx.fill'), 'fl', step === 1)}
        </div>

        <div className="fx__node fx__node--book">
          <div className="fx__bh">
            <Coin base="BTC" size={22} />
            <span className="fx__k">{t('fx.book')}</span>
            <Price v={btc} className="fx__mark" />
          </div>
          <div className="fx__spark" aria-hidden="true">
            <svg viewBox="0 0 200 48" preserveAspectRatio="none">
              <polyline points={pts} />
            </svg>
            {dotY !== null && <i className="fx__dot" style={{ top: `${(dotY / 48) * 100}%` }} />}
          </div>
          <p className="fx__k fx__tk">{t('fx.tape')}</p>
          <ul className="fx__tape">
            <li className="fx__th">
              <span>{t('fx.mkt')}</span>
              <span>{t('fx.price')}</span>
              <span>{t('fx.size')}</span>
              <span>{t('fx.time')}</span>
            </li>
            {tape.length
              ? tape.map((x) => (
                  <li key={x.k} className="num">
                    <span className="fx__sym">
                      <Coin base={x.m} size={16} />
                      {x.m}
                    </span>
                    <span className={x.s > 0 ? 'up' : 'down'}>{fmtPrice(x.p)}</span>
                    <span>{fmtUsdCompact(x.p * x.q)}</span>
                    <span>{new Date(x.t).toLocaleTimeString('en-GB', { hour12: false })}</span>
                  </li>
                ))
              : Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="num fx__ph">
                    <span>—</span>
                    <span>—</span>
                    <span>—</span>
                    <span>—</span>
                  </li>
                ))}
          </ul>
          <div className="fx__pos" data-show={step > 0 ? '1' : '0'}>
            <p className="fx__k">{step === 2 ? t('fx.closed') : t('fx.long')}</p>
            <p className="fx__pe">
              {t('fx.entry')} <b className="num" ref={entryEl}>—</b>
            </p>
            <b className="num fx__pnl" ref={pnlEl}>
              +$0.00
            </b>
          </div>
        </div>
      </div>

      <div className="fx__strip rv rv--b">
        {(
          [
            ['wall.infra', INFRA],
            ['wall.coll', TOKENS],
            ['wall.wallets', WALLETS],
          ] as const
        ).map(([k, items]) => (
          <div className="fx__g" key={k} style={{ ['--n' as string]: items.length }}>
            <p className="kicker">{t(k)}</p>
            <ul>
              {items.map((x) => (
                <li key={x.n} data-on={lit.has(x.n) ? '1' : '0'}>
                  <img src={x.src} width={28} height={28} alt="" loading="lazy" />
                  <span>{x.n}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
