import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    workerThreads: false,
  },
  transpilePackages: ['qr-kit'],
};

export default nextConfig;
