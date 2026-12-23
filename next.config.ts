import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    workerThreads: true,
  },
  transpilePackages: ['qr-kit'],
};

export default nextConfig;
