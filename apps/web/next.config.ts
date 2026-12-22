import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@tripnest/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
