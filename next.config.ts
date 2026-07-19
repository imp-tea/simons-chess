import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.NODE_ENV === "production" ? "/simons-chess" : "",
  trailingSlash: true,
  turbopack: { root: process.cwd() },
};

export default nextConfig;
