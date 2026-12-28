import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Pemilik membuka dev server dari HP lewat LAN.
  allowedDevOrigins: ['192.168.100.8'],
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
