// Token resmi LINTEL. Data dibaca dari kontraknya di X Layer pada 2026-12-28.
export const TOKEN = {
  address: '0xBE77779C322C63797899F1073027dDf5d1Fa7777',
  name: 'Lintel Trade',
  symbol: 'LTT',
  decimals: 18,
  supply: 1_000_000_000,
  chainId: 196,
  chainName: 'X Layer',
  explorer: 'https://www.oklink.com/xlayer/token/0xbe77779c322c63797899f1073027ddf5d1fa7777',
};

export const shortCa = (a = TOKEN.address) => `${a.slice(0, 6)}…${a.slice(-4)}`;
