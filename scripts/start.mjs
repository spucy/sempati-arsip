import { spawn } from "node:child_process";

const child = spawn(
  process.execPath,
  ["--import", "next/dist/server/node-environment-baseline.js", "--import", "tsx/esm", "src/server.ts"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "production",
    },
  }
);

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
