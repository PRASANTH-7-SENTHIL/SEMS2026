import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  serverExternalPackages: ["mysql2", "bcryptjs", "cloudinary", "express", "cors", "cookie-parser", "dotenv"],
};

export default nextConfig;
