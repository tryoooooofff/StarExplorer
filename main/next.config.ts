import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  outputFileTracingIncludes: { '/*': ['./server/bin/starwake'] },
  async rewrites() {
    return [{ source: '/orbit', destination: 'http://127.0.0.1:47852/orbit' }];
  },
};
export default nextConfig;
