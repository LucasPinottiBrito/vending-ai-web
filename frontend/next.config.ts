import type { NextConfig } from "next";

const backendUrl = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:4000")
  .replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/uploads/products/:path*",
        destination: `${backendUrl}/uploads/products/:path*`,
      },
    ];
  },
};

export default nextConfig;
