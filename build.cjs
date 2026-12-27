const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const root = __dirname;
process.chdir(root);
const skyCode=esbuild.buildSync({entryPoints:[path.join(root,"src/sky-worker.js")],bundle:true,write:false,minify:true}).outputFiles[0].text;
const workerCode=esbuild.buildSync({entryPoints:[path.join(root,"src/scene-worker.js")],bundle:true,write:false,minify:true}).outputFiles[0].text;
const packCode=esbuild.buildSync({entryPoints:[path.join(root,"src/pack-worker.js")],bundle:true,write:false,minify:true}).outputFiles[0].text;
const result = esbuild.buildSync({
  stdin: {
    contents: ["src/main.jsx", "src/Panels.jsx", "src/Hub.jsx", "src/Launch.jsx", "src/Backup.jsx", "src/Personal.jsx", "src/Release.jsx", "src/Flow.jsx", "src/CloudPack.jsx","src/Drives.jsx","src/Computer.jsx","src/Recovery.jsx"]
      .map((f) => fs.readFileSync(f, "utf8"))
      .join("\n"),
    resolveDir: path.join(root, "src"),
    loader: "jsx",
  },
  bundle: true,
  write: false,
  outdir: "web",
  minify: true,
  legalComments: "eof",
  define: { KYSTIK_SKY_SOURCE:JSON.stringify(skyCode), KYSTIK_PACK_SOURCE:JSON.stringify(packCode), KYSTIK_SCENE_SOURCE:JSON.stringify(workerCode), "process.env.NODE_ENV": '"production"' },
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  nodePaths: require.resolve.paths("react"),
});
const code = (ext) => result.outputFiles.find((f) => f.path.endsWith(ext)).text;
const js = code(".js").replace(/<\/script/gi, "<\\/script");
const hash = require("node:crypto")
  .createHash("sha256")
  .update(js)
  .digest("base64");
const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'self' https://padfgotuyaxsdlkpjqyy.supabase.co https://padfgotuyaxsdlkpjqyy.storage.supabase.co; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src blob:; object-src 'none'">
<title>Kystik</title><link rel="icon" href="data:image/x-icon;base64,${fs.readFileSync("desktop/Kystik.ico").toString("base64")}"><style>${code(".css")}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>`;
fs.mkdirSync("web", { recursive: true });
fs.writeFileSync("web/index.html", html);
