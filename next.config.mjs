/** @type {import('next').NextConfig} */
const config = {
  serverExternalPackages: ["bcryptjs"],
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};
export default config;
