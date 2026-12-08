import { spawnSync } from "node:child_process";

const viteBin = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(viteBin, ["vite", "build"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    CLOUDFLARE_ENV: "production",
  },
});

if (result.error) {
  console.error("Production build failed:", result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
