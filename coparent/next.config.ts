import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // This app lives in a subdirectory of a repo that has its own lockfile;
  // pin the root so Turbopack does not infer the parent project.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
