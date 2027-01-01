import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiDir = path.join(root, "app", "api");
const tmpApiDir = path.join(root, ".firebase-tmp-api");

let movedApi = false;

try {
  if (fs.existsSync(tmpApiDir)) {
    fs.rmSync(tmpApiDir, { recursive: true, force: true });
  }
  if (fs.existsSync(apiDir)) {
    fs.renameSync(apiDir, tmpApiDir);
    movedApi = true;
  }

  execSync("npx next build", {
    stdio: "inherit",
    cwd: root,
    env: {
      ...process.env,
      FIREBASE_STATIC_EXPORT: "1",
      NEXT_PUBLIC_APP_URL: "https://keep27-journal-app.web.app",
      NEXT_PUBLIC_API_BASE_URL: "https://keep27.vercel.app",
    },
  });
} finally {
  if (movedApi && fs.existsSync(tmpApiDir)) {
    fs.renameSync(tmpApiDir, apiDir);
  }
}
