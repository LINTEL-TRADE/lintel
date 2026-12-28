'use client';

import { useEffect, useState } from 'react';
import type { Address } from 'viem';
import { useWallet } from '@/lib/wallet';
import { setMode } from '@/lib/mode';
import { toast } from '@/lib/toast';
import { NET } from '@/lib/orderly/config';
import { accountIdOf, findAccount } from '@/lib/orderly/client';
import { useOrderly } from '@/lib/orderly/useOrderly';
import * as T from '@/lib/orderly/trade';
import { Onboard } from '../trade/LiveSetup';
import { Shell } from './Shell';

/*
 * Halaman khusus pemilik (tidak ada di menu, tidak diindeks mesin pencari).
 * Hanya dompet admin broker yang bisa menyimpan; Orderly sendiri menolak dompet lain.
 * Teks sengaja bahasa Indonesia karena hanya dipakai pemilik.
 */
const ADMIN = '0xc3fb8321b7a7fc6b6a0c91cfcb8768b43d810f72';
const pct = (v: number) => Math.round(v * 1000) / 10;
const dec = (v: string) => v.replace(/[^0-9.]/g, '');

function Field({ label, value, set, ph }: { label: string; value: string; set: (v: string) => void; ph?: string }) {
  return (
    <label className="adm__f">
      <span>{label}</span>
      <input className="num" value={value} placeholder={ph} onChange={(e) => set(e.target.value)} />
    </label>
  );
}

function Body() {
  const w = useWallet();
  const o = useOrderly();
  const { phase, acc } = o;
  const [cfg, setCfg] = useState<T.OAutoCfg | null>(null);
  const [form, setForm] = useState({ enable: true, vol: '0', rr: '25', re: '10', desc: 'LINTEL referral' });
  const [code, setCode] = useState({ addr: '', code: '', rr: '25', re: '10' });
  const isAdmin = w.address?.toLowerCase() === ADMIN;

  useEffect(() => setMode('live'), []);
  useEffect(() => {
    if (phase !== 'ready' || !isAdmin) return;
    const a = acc();
    if (!a) return;
    T.autoCfg(a)
      .then((c) => {
        setCfg(c);
        setForm({ enable: !!c.enable, vol: String(c.required_trading_volume ?? 0), rr: String(pct(c.referrer_rebate ?? 0)), re: String(pct(c.referee_rebate ?? 0)), desc: c.description || 'LINTEL referral' });
      })
      .catch(() => setCfg(null));
  }, [phase, acc, isAdmin]);

  if (!w.address)
    return (
      <div className="pf__panel adm">
        <p>Sambungkan dompet admin (Rabby, alamat 0xc3fB…0F72).</p>
        <button type="button" className="btn btn--hot btn--sm" onClick={() => w.setOpen(true)}>
          Sambungkan dompet
        </button>
      </div>
    );
  if (!isAdmin)
    return (
      <div className="pf__panel adm">
        <p>Dompet yang tersambung bukan dompet admin LINTEL. Ganti ke 0xc3fB…0F72 di Rabby.</p>
      </div>
    );
  if (phase !== 'ready')
    return (
      <div className="pf__panel adm">
        <p>Satu kali saja: pindah ke X Layer lalu tanda tangan &quot;Enable trading&quot; supaya halaman ini bisa menyimpan pengaturan.</p>
        <Onboard />
      </div>
    );

  const rr = Number(form.rr) / 100;
  const re = Number(form.re) / 100;
  const badRates = !(rr >= 0 && re >= 0 && rr + re <= 1);

  const save = () => {
    const a = acc();
    if (!a || badRates) return;
    const body: T.OAutoCfg = { required_trading_volume: Number(form.vol) || 0, max_rebate: Math.min(1, rr + re), referrer_rebate: rr, referee_rebate: re, enable: form.enable, description: form.desc };
    o.run('ref', async () => {
      await T.setAutoCfg(a, body);
      setCfg(body);
      toast('Pengaturan referral tersimpan', 'up');
    });
  };

  const create = () => {
    const a = acc();
    const addr = code.addr.trim() as Address;
    if (!a || !/^0x[0-9a-fA-F]{40}$/.test(addr) || !/^[A-Z0-9]{4,12}$/.test(code.code)) return;
    const crr = Number(code.rr) / 100;
    const cre = Number(code.re) / 100;
    o.run('code', async () => {
      if (!(await findAccount(NET, addr))) throw new Error('Alamat ini belum punya akun LINTEL. Minta dia setup Live dulu.');
      await T.createRef(a, { account_id: accountIdOf(addr, NET.brokerId), referral_code: code.code, bonus_max_rebate_rate: Math.min(1, crr + cre), bonus_referrer_rebate_rate: crr, bonus_referee_rebate_rate: cre });
      toast(`Kode ${code.code} dibuat`, 'up');
      setCode({ ...code, code: '' });
    });
  };

  return (
    <div className="adm__grid">
      <section className="pf__panel adm">
        <h2 className="pf__h">Referral otomatis</h2>
        <p className="adm__d">Setiap pengguna LINTEL otomatis dapat kode referral setelah volume trading-nya mencapai batas di bawah. Persentase diambil dari bagian fee LINTEL (setelah potongan Orderly).</p>
        <p className="adm__now">
          Status sekarang: {cfg ? (cfg.enable ? `AKTIF · min $${cfg.required_trading_volume} · pengundang ${pct(cfg.referrer_rebate)}% · teman ${pct(cfg.referee_rebate)}%` : 'MATI') : 'belum pernah diatur'}
        </p>
        <label className="adm__chk">
          <input type="checkbox" checked={form.enable} onChange={(e) => setForm({ ...form, enable: e.target.checked })} /> Aktifkan referral otomatis
        </label>
        <Field label="Volume minimal sebelum dapat kode (USD, 0 = langsung dapat)" value={form.vol} set={(v) => setForm({ ...form, vol: dec(v) })} />
        <Field label="Bagian untuk pengundang (%)" value={form.rr} set={(v) => setForm({ ...form, rr: dec(v) })} />
        <Field label="Potongan untuk teman yang diundang (%)" value={form.re} set={(v) => setForm({ ...form, re: dec(v) })} />
        {badRates && <p className="adm__err">Jumlah kedua persentase maksimal 100%.</p>}
        <button type="button" className="btn btn--hot btn--sm" disabled={!!o.busy || badRates} onClick={save}>
          {o.busy === 'ref' ? 'Cek dompet…' : 'Simpan pengaturan'}
        </button>
      </section>
      <section className="pf__panel adm">
        <h2 className="pf__h">Buat kode khusus</h2>
        <p className="adm__d">Untuk partner atau KOL: kode pilihan sendiri (huruf besar dan angka, 4–12 karakter) untuk alamat yang sudah setup Live di LINTEL.</p>
        <Field label="Alamat dompet partner" value={code.addr} ph="0x…" set={(v) => setCode({ ...code, addr: v.trim() })} />
        <Field label="Kode" value={code.code} ph="LINTEL" set={(v) => setCode({ ...code, code: v.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
        <Field label="Bagian untuk pengundang (%)" value={code.rr} set={(v) => setCode({ ...code, rr: dec(v) })} />
        <Field label="Potongan untuk teman (%)" value={code.re} set={(v) => setCode({ ...code, re: dec(v) })} />
        <button type="button" className="btn btn--line btn--sm" disabled={!!o.busy} onClick={create}>
          {o.busy === 'code' ? 'Cek dompet…' : 'Buat kode'}
        </button>
      </section>
    </div>
  );
}

export function AdminApp() {
  return (
    <Shell title="Admin LINTEL">
      <Body />
    </Shell>
  );
}
