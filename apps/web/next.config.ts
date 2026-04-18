import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@wa-commerce/types'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
};

export default nextConfig;
