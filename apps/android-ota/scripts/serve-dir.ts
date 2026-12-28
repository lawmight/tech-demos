const dir = process.argv[2];
const port = Number(process.argv[3] ?? 8765);
if (!dir) {
  throw new Error("usage: bun scripts/serve-dir.ts DIR PORT");
}

Bun.serve({
  hostname: "0.0.0.0",
  port,
  async fetch(req) {
    const url = new URL(req.url);
    const name = url.pathname === "/" ? "/version.json" : url.pathname;
    const file = Bun.file(`${dir}${name}`);
    if (!(await file.exists())) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(file);
  },
});

console.log(`serving ${dir} on ${port}`);
