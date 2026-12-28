'use client';

import { useLang } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useFavs } from '@/lib/favs';
import { change } from '@/lib/markets';
import { Coin } from '../Coin';

/** Bar pasar favorit: logo, nama, perubahan 24 jam. Klik untuk pindah pasar. */
export function FavRail({ base, onPick }: { base: string; onPick: (s: string) => void }) {
  const { t } = useLang();
  const live = useLive();
  const favs = useFavs();
  const by = new Map((live?.markets ?? []).map((m) => [m.s, m]));
  return (
    <div className="fv">
      <span className="fv__k">
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m8 1.5 2 4.2 4.6.6-3.4 3.2.9 4.5L8 11.8 3.9 14l.9-4.5L1.4 6.3 6 5.7Z" fill="currentColor" />
        </svg>
        {t('mb.favs')}
      </span>
      <div className="fv__list">
        {favs.map((s) => {
          const m = by.get(s);
          const c = m ? change(m) : 0;
          return (
            <button key={s} type="button" aria-current={s === base} onClick={() => onPick(s)}>
              <Coin base={s} size={14} />
              <span>{s}USDC</span>
              {m && (
                <em className={`num ${c >= 0 ? 'up' : 'down'}`}>
                  {c >= 0 ? '+' : ''}
                  {c.toFixed(2)}%
                </em>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
