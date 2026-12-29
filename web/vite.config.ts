import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The emulator's certificate is self-signed and new on every start, so the browser
// talks to it through here. scripts/stack.mjs sets both URLs, and NODE_EXTRA_CA_CERTS
// so that Node trusts the certificate. A production build uses none of this.
const proxy = (path: string, target = "") => ({
  [path]: { target, changeOrigin: true, rewrite: (url: string) => url.slice(path.length) || "/" },
});

export default defineConfig(({ command }) => {
  const { AWS_ENDPOINT_URL, API_URL } = process.env;
  if (command === "serve" && !(AWS_ENDPOINT_URL && API_URL)) throw new Error("Start the UI with `task dev`, which starts the emulator first");
  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true, proxy: { ...proxy("/_cognito", AWS_ENDPOINT_URL), ...proxy("/_api", API_URL) } },
  };
});
