import { existsSync } from "node:fs";

// Scripts run outside Next.js, so they read .env.local themselves (values already set win)
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}
