import type { NextConfig } from "next";

const backendPort = process.env.BACKEND_PORT || "5000";
const backendOrigin = process.env.BACKEND_ORIGIN || `http://localhost:${backendPort}`;

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
