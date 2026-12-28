'use client';

import { useEffect, useRef } from 'react';
import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useOnScreen, useReducedMotion, useReveal } from '@/lib/hooks';
import { Coin } from './Coin';
import { Price } from './Price';

const XLAYER = '/logos/xlayer.png';
const ORDERLY = '/logos/order.png';
const OKB = '/logos/okb.png';

const WALLETS = [
  { n: 'MetaMask', src: '/logos/metamask.svg' },
  { n: 'OKX Wallet', src: '/logos/okx.svg' },
  { n: 'Rabby', src: '/logos/rabby.svg' },
  { n: 'WalletConnect', src: '/logos/walletconnect.svg' },
];
const COLL = [
  { n: 'USDC', src: '/logos/usdc.svg' },
  { n: 'USDG', src: '/logos/usdg.svg' },
  { n: 'OKB', src: OKB },
];
const INFRA = [
  { n: 'X Layer', src: XLAYER },
  { n: 'Orderly', src: ORDERLY },
];
const ROWS = 7;

/** Kedalaman buku order sebagai gambaran bergerak (bentuknya ilustrasi, harga tengahnya asli). */
function Depth({ run }: { run: boolean }) {
  const live = useLive();
  const box = useRef<HTMLDivElement | null>(null);
  const btc = live?.markets.find((m) => m.s === 'BTC');

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const bars = Array.from(el.querySelectorAll<HTMLElement>('.depth__bar'));
    const set = () => {
      bars.forEach((b, i) => {
        const far = (i < ROWS ? ROWS - 1 - i : i - ROWS) / (ROWS - 1); // 0 dekat harga tengah, 1 jauh
        const v = 0.16 + far * 0.6 + Math.random() * 0.24;
        b.style.transform = `scaleX(${Math.min(1, v).toFixed(3)})`;
      });
    };
    set();
    if (!run) return;
    const id = setInterval(set, 1200);
    return () => clearInterval(id);
  }, [run]);

  return (
    <div className="depth" ref={box} aria-hidden="true">
      {Array.from({ length: ROWS }, (_, i) => (
        <i className="depth__bar depth__bar--ask" key={`a${i}`} />
      ))}
      <div className="depth__mid">
        <Coin base="BTC" size={20} />
        <span>BTC-PERP</span>
        <Price v={btc?.p} />
      </div>
      {Array.from({ length: ROWS }, (_, i) => (
        <i className="depth__bar depth__bar--bid" key={`b${i}`} />
      ))}
    </div>
  );
}

function Rail({ coins }: { coins?: { n: string; src: string }[] }) {
  const lane = (back: boolean) => (
    <div className={`rail__lane${back ? ' rail__lane--back' : ''}`}>
      {[0, 1, 2].map((i) => (
        <span className="rail__mv" key={i} style={{ animationDelay: `${(-(i + (back ? 0.5 : 0)) * 1.6).toFixed(1)}s` }}>
          {coins ? <Coin base={coins[i % coins.length].n} src={coins[i % coins.length].src} size={28} /> : <i className="rail__blip" />}
        </span>
      ))}
    </div>
  );
  return (
    <div className={`rail${coins ? '' : ' rail--data'}`} aria-hidden="true">
      {lane(false)}
      {lane(true)}
    </div>
  );
}

function Cells({ items }: { items: { n: string; src: string }[] }) {
  return (
    <ul className="wall__cells">
      {items.map((x) => (
        <li key={x.n}>
          <Coin base={x.n} src={x.src} size={30} />
          <span>{x.n}</span>
        </li>
      ))}
    </ul>
  );
}

export function Flow() {
  const { t } = useLang();
  const live = useLive();
  const reveal = useReveal<HTMLElement>();
  const [mapRef, on] = useOnScreen<HTMLDivElement>();
  const reduced = useReducedMotion();
  const run = on && !reduced;

  return (
    <section className="flow" ref={reveal}>
      <h2 className="display rv">{t('flow.title')}</h2>

      <div className="flow__map rv rv--b" ref={mapRef} data-run={run ? '1' : '0'}>
        <div className="st">
          <div className="st__card st__card--chalk">
            <div className="st__wallets">
              {WALLETS.map((w) => (
                <img key={w.n} src={w.src} width={52} height={52} alt={w.n} loading="lazy" />
              ))}
            </div>
          </div>
          <h3>{t('flow.1')}</h3>
          <p>{t('flow.1d')}</p>
        </div>

        <div className="flow__rail">
          <Rail coins={COLL} />
          <p className="flow__back">← {t('flow.back')}</p>
        </div>

        <div className="st">
          <div className="st__card st__card--hot">
            <img className="st__chain" src={XLAYER} width={76} height={76} alt="X Layer" loading="lazy" />
            <p className="st__block num">
              <i className="pulse" aria-hidden="true" />
              {live?.block ? live.block.toLocaleString('en-US') : '—'}
            </p>
          </div>
          <h3>{t('flow.2')}</h3>
          <p>{t('flow.2d')}</p>
        </div>

        <div className="flow__rail">
          <Rail />
        </div>

        <div className="st st--wide">
          <div className="st__card st__card--ink">
            <Depth run={run} />
          </div>
          <h3>{t('flow.3')}</h3>
          <p>{t('flow.3d')}</p>
        </div>
      </div>

      <div className="wall rv rv--b">
        <div className="wall__g" style={{ ['--n' as string]: INFRA.length }}>
          <p className="kicker">{t('wall.infra')}</p>
          <Cells items={INFRA} />
        </div>
        <div className="wall__g" style={{ ['--n' as string]: COLL.length }}>
          <p className="kicker">{t('wall.coll')}</p>
          <Cells items={COLL} />
        </div>
        <div className="wall__g" style={{ ['--n' as string]: WALLETS.length }}>
          <p className="kicker">{t('wall.wallets')}</p>
          <Cells items={WALLETS} />
        </div>
      </div>
    </section>
  );
}
