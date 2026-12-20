import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/apps/crm", destination: "https://visto-crm.vercel.app/index.html" },
      { source: "/apps/crm/data", destination: "https://visto-crm.vercel.app/api/directory" },
    ];
  },
};

export default nextConfig;
