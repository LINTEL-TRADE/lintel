'use client';

import { useLang } from '@/lib/i18n';
import type { Viz } from '@/lib/docs';

// Ilustrasi kecil yang digambar dengan kode untuk halaman Docs (tanpa gambar luar).
const T = (lang: string, en: string, zh: string) => (lang === 'zh' ? zh : en);

function Flow() {
  const { lang } = useLang();
  const steps = [
    [T(lang, 'Your wallet', '你的钱包'), 'X Layer'],
    [T(lang, 'Orderly vault', 'Orderly 金库'), T(lang, 'holds deposits', '保管存入资金')],
    [T(lang, 'Order book', '订单簿'), T(lang, 'shared by many exchanges', '多家交易所共享')],
    ['LINTEL', T(lang, 'the screen you trade on', '你交易的界面')],
  ];
  return (
    <div className="dv dv--flow">
      {steps.map(([a, b], i) => (
        <div key={i} className="dv__node" data-hot={i === 3 ? '1' : undefined}>
          <b>{a}</b>
          <small>{b}</small>
        </div>
      ))}
    </div>
  );
}

function Collat() {
  const rows: [string, number, string][] = [
    ['USDT0', 1, ''],
    ['USDC', 1, '/logos/usdc.svg'],
    ['USDG', 0.98, '/logos/usdg.svg'],
    ['OKB', 0.75, '/logos/okb.png'],
  ];
  return (
    <div className="dv dv--bars">
      {rows.map(([n, w, src]) => (
        <div key={n} className="dv__bar">
          <span className="dv__tok">
            {src ? <img src={src} alt="" width={18} height={18} /> : <i className="coin coin--none" style={{ width: 18, height: 18 }} />}
            {n}
          </span>
          <span className="dv__track">
            <i style={{ ['--w' as string]: w }} data-low={w < 0.9 ? '1' : undefined} />
          </span>
          <b className="num">{Math.round(w * 100)}%</b>
        </div>
      ))}
    </div>
  );
}

function Fees() {
  const { lang } = useLang();
  return (
    <div className="dv dv--fees">
      <p className="dv__cap">{T(lang, 'Where a 0.06% taker fee goes', '0.06% Taker 手续费的去向')}</p>
      <div className="dv__split">
        <span style={{ flex: 1 }}>
          <b className="num">0.03%</b> Orderly
        </span>
        <span style={{ flex: 1 }} data-hot="1">
          <b className="num">0.03%</b> LINTEL
        </span>
      </div>
    </div>
  );
}

function Liq() {
  const { lang } = useLang();
  return (
    <div className="dv dv--liq">
      <div className="dv__meter">
        <span data-z="ok">{T(lang, 'Healthy', '健康')}</span>
        <span data-z="warn">{T(lang, 'At risk', '有风险')}</span>
        <span data-z="liq">{T(lang, 'Liquidation', '强平')}</span>
      </div>
      <p className="dv__cap">{T(lang, 'Margin ratio falls as losses grow. Below maintenance, the position is closed.', '亏损扩大时保证金率下降，低于维持水平时仓位会被平掉。')}</p>
    </div>
  );
}

export function DocsViz({ kind }: { kind: Viz }) {
  if (kind === 'flow') return <Flow />;
  if (kind === 'collat') return <Collat />;
  if (kind === 'fees') return <Fees />;
  return <Liq />;
}
