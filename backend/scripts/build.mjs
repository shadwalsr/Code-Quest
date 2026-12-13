import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ZipArchive } from "archiver";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, "..");
const distDir = path.join(backendDir, "dist");

const FUNCTIONS = ["verify-api", "issuer-api", "fraud-radar"];

/**
 * Create a zip archive containing only index.js at the archive root.
 */
function zipSingleEntry(sourceFile, zipPath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const archive = new ZipArchive({ zlib: { level: 9 } });

    output.on("close", resolve);
    output.on("error", reject);
    archive.on("error", reject);

    archive.pipe(output);
    archive.file(sourceFile, { name: "index.js" });
    archive.finalize();
  });
}

await fsp.mkdir(distDir, { recursive: true });

for (const fnName of FUNCTIONS) {
  const entryPoint = path.join(backendDir, fnName, "index.js");
  const fnOutDir = path.join(distDir, fnName);
  const outfile = path.join(fnOutDir, "index.js");
  const zipPath = path.join(distDir, `${fnName}.zip`);

  await fsp.rm(fnOutDir, { recursive: true, force: true });
  await fsp.mkdir(fnOutDir, { recursive: true });

  await esbuild.build({
    entryPoints: [entryPoint],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    external: ["@aws-sdk/*"],
    minify: false,
    sourcemap: false,
    outfile,
  });

  await zipSingleEntry(outfile, zipPath);
  const stat = await fsp.stat(zipPath);
  const kb = (stat.size / 1024).toFixed(1);
  console.log(`Built ${path.relative(backendDir, zipPath)} (${kb} KB)`);
}
