'use client';

import { useEffect, useState } from 'react';

/*
 * Blokir wilayah: setor dan trading perp ditutup untuk wilayah yang dilarang Orderly
 * ditambah Indonesia (keputusan pemilik). Web tetap bisa dibuka, dan penarikan dana tetap boleh.
 * Wilayah dibaca dari Orderly sendiri (/v1/ip_info), jadi sama dengan yang dilihat Orderly.
 */
const API = 'https://api.orderly.org';
const EXTRA = ['Indonesia'];
// Dompet admin LINTEL boleh menguji dari Indonesia.
const EXEMPT = ['0xc3fb8321b7a7fc6b6a0c91cfcb8768b43d810f72'];

export type Geo = { ready: boolean; region: string; blocked: boolean };
let cached: Promise<{ region: string; city: string; countries: string[]; cities: string[] }> | null = null;

function load() {
  cached ??= Promise.all([
    fetch(`${API}/v1/ip_info`, { cache: 'no-store' }).then((r) => r.json()),
    fetch(`${API}/v1/restricted_areas`, { cache: 'no-store' }).then((r) => r.json()),
  ]).then(([ip, ra]) => {
    const split = (s: unknown) => String(s ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    return {
      region: String(ip?.data?.region ?? ''),
      city: String(ip?.data?.city ?? ''),
      countries: [...split(ra?.data?.invalid_web_country), ...EXTRA.map((x) => x.toLowerCase())],
      cities: split(ra?.data?.invalid_web_city),
    };
  });
  return cached;
}

export function useGeo(address?: string | null): Geo {
  const [g, setG] = useState<Geo>({ ready: false, region: '', blocked: false });
  useEffect(() => {
    let stop = false;
    load()
      .then((d) => {
        if (stop) return;
        const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
        const hit = d.countries.includes(d.region.toLowerCase()) || d.cities.includes(d.city.toLowerCase());
        setG({ ready: true, region: d.region, blocked: hit && !dev });
      })
      .catch(() => {
        cached = null;
        if (!stop) setG({ ready: true, region: '', blocked: false });
      });
    return () => {
      stop = true;
    };
  }, []);
  const exempt = !!address && EXEMPT.includes(address.toLowerCase());
  return exempt ? { ...g, blocked: false } : g;
}
