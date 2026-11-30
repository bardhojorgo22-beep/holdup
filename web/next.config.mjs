/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        // Demo scam pages must never show up in search engines.
        source: "/demo/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
