'use client';

import { useEffect, useState } from 'react';
import { createPublicClient, http, defineChain } from 'viem';
import { useLang, type Key } from '@/lib/i18n';
import { useWallet, XLAYER } from '@/lib/wallet';
import { toast } from '@/lib/toast';
import { TOKEN } from '@/lib/token';
import { hrefOf, LINKS } from '@/lib/social';
import { XLogo, GithubLogo } from '../Social';
import { Shell } from './Shell';
import { LttTerminal } from './LttTerminal';

const xlayer = defineChain({ id: 196, name: 'X Layer', nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.xlayer.tech'] } } });
const ERC20 = [
  { type: 'function', name: 'totalSupply', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
] as const;
const SAFE: Key[] = ['ca.s1', 'ca.s2', 'ca.s3', 'ca.s4'];

/** Data token dibaca langsung dari kontrak di X Layer (bukan dari server kita). */
function useOnchain() {
  const [d, setD] = useState<{ name: string; symbol: string; supply: number } | null>(null);
  useEffect(() => {
    const pc = createPublicClient({ chain: xlayer, transport: http() });
    const a = TOKEN.address as `0x${string}`;
    Promise.all([
      pc.readContract({ address: a, abi: ERC20, functionName: 'name' }),
      pc.readContract({ address: a, abi: ERC20, functionName: 'symbol' }),
      pc.readContract({ address: a, abi: ERC20, functionName: 'totalSupply' }),
    ])
      .then(([name, symbol, ts]) => setD({ name, symbol, supply: Number(ts / 10n ** BigInt(TOKEN.decimals)) }))
      .catch(() => setD(null));
  }, []);
  return d;
}

function Body() {
  const { t } = useLang();
  const w = useWallet();
  const chain = useOnchain();
  const [copied, setCopied] = useState(false);
  const a = TOKEN.address;

  const copy = () => {
    navigator.clipboard?.writeText(a).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const add = async () => {
    const p = w.active?.provider;
    if (!p || !w.address) return w.setOpen(true);
    try {
      if (w.chainId !== XLAYER) await w.switchNet();
      await p.request({
        method: 'wallet_watchAsset',
        params: { type: 'ERC20', options: { address: a, symbol: TOKEN.symbol, decimals: TOKEN.decimals, image: `${location.origin}/ltt.png` } },
      });
      toast(t('ca.added'), 'up');
    } catch {}
  };

  return (
    <div className="ca">
      <section className="ca__hero">
        <div className="ca__glow" aria-hidden="true" />
        <p className="ca__k">
          <i aria-hidden="true" />
          {t('ca.k')}
        </p>
        <h2 className="ca__h">
          {TOKEN.name} <span>${TOKEN.symbol}</span>
        </h2>
        <p className="ca__lead">{t('ca.lead')}</p>
        <button type="button" className="ca__addr num" onClick={copy} aria-label={t('ca.copy')}>
          <span>{a.slice(0, -4)}</span>
          <b>{a.slice(-4)}</b>
          <em>{copied ? t('rf.copied') : t('ca.copy')}</em>
        </button>
        <div className="ca__btns">
          <button type="button" className="btn btn--hot btn--sm" onClick={copy}>
            {copied ? t('rf.copied') : t('ca.copyfull')}
          </button>
          <button type="button" className="btn btn--line btn--sm" onClick={add}>
            {t('ca.add')}
          </button>
          <a className="btn btn--line btn--sm" href={TOKEN.explorer} target="_blank" rel="noopener noreferrer">
            {t('ca.explorer')}
          </a>
        </div>
      </section>

      <LttTerminal />

      <section className="ca__facts">
        {(
          [
            ['ca.f1', TOKEN.chainName],
            ['ca.f2', String(TOKEN.chainId)],
            ['ca.f3', 'ERC-20'],
            ['ca.f4', String(TOKEN.decimals)],
            ['ca.f5', `${(chain?.supply ?? TOKEN.supply).toLocaleString('en-US')} ${TOKEN.symbol}`],
            ['ca.f6', chain ? `${chain.name} · ${chain.symbol}` : '…'],
          ] as [Key, string][]
        ).map(([k, v], i) => (
          <div key={k} className="ca__fact">
            <p>{t(k)}</p>
            <b className={i === 0 ? '' : 'num'}>
              {i === 0 && <img src="/logos/xlayer.png" alt="" width={16} height={16} />}
              {v}
            </b>
            {i === 5 && chain && <small>{t('ca.onchain')}</small>}
          </div>
        ))}
      </section>

      <section className="ca__row">
        <div className="pf__panel ca__safe">
          <h3 className="pf__h">{t('ca.safe')}</h3>
          <ol>
            {SAFE.map((k, i) => (
              <li key={k}>
                <span className="num">{i + 1}</span>
                <p>{t(k, { end: a.slice(-4) })}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="pf__panel ca__follow">
          <h3 className="pf__h">{t('ca.follow')}</h3>
          <p>{t('ca.followd')}</p>
          <a className="ca__soc" href={hrefOf(LINKS.x)} target="_blank" rel="noopener noreferrer">
            <XLogo size={18} />
            <span>
              <b>@linteltrade</b>
              <small>x.com/linteltrade</small>
            </span>
          </a>
          <a className="ca__soc" href={hrefOf(LINKS.github)} target="_blank" rel="noopener noreferrer">
            <GithubLogo size={18} />
            <span>
              <b>LINTEL-TRADE</b>
              <small>github.com/LINTEL-TRADE</small>
            </span>
          </a>
        </div>
      </section>
      <p className="ca__note">{t('ca.note')}</p>
    </div>
  );
}

export function CaApp() {
  const { t } = useLang();
  return (
    <Shell title={t('ca.title')} wide>
      <Body />
    </Shell>
  );
}
