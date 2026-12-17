// 本地只读起面板：静态文件 + 真实服务端动作（跑在数据库副本上，不碰原库）。
// 用法: bun serve_panel.ts [端口]   默认 4517
// 网址: http://127.0.0.1:<端口>/spaces/v2/your-panel-slug/
import { Database } from "bun:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SLUG = "your-panel-slug";
const SPACE = process.env.SPACE_DIR || path.join(os.homedir(), "workspace/ts-spaces", SLUG);
const DIST = path.join(SPACE, "client/dist");
const { drizzle } = await import(path.join(SPACE, "node_modules/drizzle-orm/bun-sqlite/index.js"));
const port = Number(process.argv[2] || 4517);

// 数据库副本：每次启动重新复制，自检里点出来的写入只落在副本上
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "panel-check-"));
const dbCopy = path.join(tmpDir, "app.db");
fs.copyFileSync(path.join(SPACE, "app.db"), dbCopy);
const sqlite = new Database(dbCopy);
const blobIdx = new Database(path.join(SPACE, "blobs/index.sqlite"), { readonly: true });
const memBlobs = new Map<string, { type: string; body: Uint8Array }>();

function blobFile(key: string) {
  const r = blobIdx.query("select content_type, object_id from blobs where key = ?").get(key) as any;
  if (!r?.object_id) return null;
  const f = path.join(SPACE, "blobs/objects", r.object_id.slice(0, 2), r.object_id);
  return fs.existsSync(f) ? { type: r.content_type, file: f } : null;
}

const mod = await import(path.join(SPACE, "server/dist/actions.js"));
const Actions = mod.Actions ?? mod.default;
const unavailable = (what: string) => async () => { throw new Error(`自检模式下不可用: ${what}`); };
const ctx: any = {
  db: () => drizzle(sqlite),
  blobs: {
    getUrl: async (k: string) => `./blobs/${encodeURIComponent(k)}`,
    head: async (k: string) => (memBlobs.has(k) || blobFile(k) ? { key: k } : null),
    get: async (k: string) => memBlobs.get(k)?.body ?? (blobFile(k) ? fs.readFileSync(blobFile(k)!.file) : null),
    put: async (k: string, body: any, opts?: any) => { memBlobs.set(k, { type: opts?.contentType || "application/octet-stream", body: new Uint8Array(await new Response(body).arrayBuffer()) }); return { key: k }; },
    delete: async (k: string) => { memBlobs.delete(k); },
    list: async () => ({ items: [] }),
  },
  invalidateQueries: () => {},
  agent: new Proxy({}, { get: (_, p) => unavailable(`agent.${String(p)}`) }),
  inference: new Proxy({}, { get: (_, p) => unavailable(`inference.${String(p)}`) }),
  executePrivileged: unavailable("executePrivileged"),
};

const actionLog: string[] = [];
Bun.serve({
  port, hostname: "127.0.0.1",
  async fetch(req) {
    const u = new URL(req.url);
    const pre = `/spaces/v2/${SLUG}/`;
    if (!u.pathname.startsWith(pre)) return Response.redirect(pre, 302);
    const rel = decodeURIComponent(u.pathname.slice(pre.length));
    if (req.method === "POST" && (rel === "actions" || rel === "actions_stream")) {
      const { action, args } = await req.json() as any;
      const a = Actions?.[action];
      if (!a) return Response.json({ error: `没有这个动作: ${action}` }, { status: 404 });
      try {
        const parsed = a.request ? a.request.parse(args ?? {}) : args;
        const data = await a.handler(ctx, parsed);
        actionLog.push(`ok ${action}`);
        return Response.json({ data });
      } catch (e: any) {
        actionLog.push(`err ${action}: ${e?.message}`);
        return Response.json({ error: String(e?.message || e) }, { status: 500 });
      }
    }
    if (rel === "__selfcheck_log") return Response.json(actionLog);
    if (rel.startsWith("blobs/")) {
      const k = rel.slice(6);
      const m = memBlobs.get(k);
      if (m) return new Response(m.body, { headers: { "content-type": m.type } });
      const b = blobFile(k);
      return b ? new Response(Bun.file(b.file), { headers: { "content-type": b.type } }) : new Response("no", { status: 404 });
    }
    const f = path.join(DIST, rel === "" ? "index.html" : rel);
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return new Response("not found", { status: 404 });
    return new Response(Bun.file(f));
  },
});
console.log(`READY http://127.0.0.1:${port}/spaces/v2/${SLUG}/  (数据库副本 ${dbCopy})`);
