'use client';

import Link from 'next/link';
import { useLang, type Key } from '@/lib/i18n';
import { Coin } from '../Coin';
import { Board } from './RewardsApp';
import { Shell } from './Shell';

export function LeaderboardApp() {
  const { t } = useLang();
  return (
    <Shell title={t('nav.leaderboard')} lead={t('nav.lbd')}>
      <div className="pf__panel">
        <Board />
      </div>
    </Shell>
  );
}

const QA = Array.from({ length: 10 }, (_, i) => [`ln.q${i + 1}`, `ln.a${i + 1}`] as [Key, Key]);
const FLOW: Key[] = ['nav.swap', 'nav.bridge', 'dp.deposit', 'nav.trade', 'tr.withdraw'];

export function LearnApp() {
  const { t } = useLang();
  return (
    <Shell title={t('ln.title')} lead={t('ln.lead')}>
      <section className="ln">
        <div className="ln__flow pf__panel">
          {FLOW.map((k, i) => (
            <div key={k} className="ln__step">
              <span className="num">{i + 1}</span>
              <b>{t(k)}</b>
            </div>
          ))}
        </div>
        <div className="ln__qa">
          {QA.map(([q, a], i) => (
            <details key={q} className="pf__panel ln__item" open={i < 2}>
              <summary>
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
                {t(q)}
              </summary>
              <p>{t(a)}</p>
            </details>
          ))}
        </div>
        <Link href="/trade" className="btn btn--hot ln__cta">
          {t('tr.practice')} · {t('pf.go')}
        </Link>
      </section>
    </Shell>
  );
}
