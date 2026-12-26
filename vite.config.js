import { defineConfig } from "vite";
import { mkdirSync, appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
function register(server) {
  server.middlewares.use("/api/enquire", async (req, res) => {
    const fail = (code) => {
      res.statusCode = code;
      res.end();
    };
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return fail(403);
    let record;
    try {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return fail(413);
      }
      const { name, email, phone, floor } = JSON.parse(raw);
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 90 ||
        typeof email !== "string" ||
        email.length > 160 ||
        !/^\S+@[^\s@]+\.\S+$/.test(email) ||
        typeof phone !== "string" ||
        !/^([6-9]\d{9})$/.test(phone) ||
        !Number.isInteger(floor) ||
        floor < 1 ||
        floor > 30 ||
        floor === 15
      )
        return fail(400);
      record = {
        id: randomUUID(),
        date: new Date().toISOString(),
        name,
        email,
        phone,
        floor,
      };
    } catch {
      return fail(400);
    }
    try {
      const dir = process.env.AURELIA_STORE || join(homedir(), ".aurelia");
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      appendFileSync(
        join(dir, "enquiries.jsonl"),
        JSON.stringify(record) + "\n",
        { mode: 0o600 },
      );
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ id: record.id }));
    } catch {
      fail(500);
    }
  });
}
export default defineConfig({
  plugins: [
    {
      name: "enquiries",
      configureServer: register,
      configurePreviewServer: register,
    },
  ],
  server: {
    fs: { deny: [".env*", "**/.git/**", "**/.venv/**", "**/tools/**"] },
  },
  build: { chunkSizeWarningLimit: 1600 },
});
