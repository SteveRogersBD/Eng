import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  async headers() {
    const production = process.env.NODE_ENV === "production";
    const storageOrigins: string[] = [];
    if (process.env.S3_ENDPOINT) {
      const endpoint = new URL(process.env.S3_ENDPOINT);
      storageOrigins.push(endpoint.origin);
      if (process.env.S3_FORCE_PATH_STYLE === "false" && process.env.S3_BUCKET) {
        endpoint.hostname = `${process.env.S3_BUCKET}.${endpoint.hostname}`;
        storageOrigins.push(endpoint.origin);
      }
    }
    const connections = [
      "'self'",
      ...storageOrigins,
      ...(!production ? ["ws://localhost:*", "ws://127.0.0.1:*"] : []),
    ]
      .filter(Boolean)
      .join(" ");
    const frames = ["'self'", ...storageOrigins].join(" ");
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: `default-src 'self'; script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src ${connections}; frame-src ${frames}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
          },
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ]
            : []),
        ],
      },
    ];
  },
};
export default config;
