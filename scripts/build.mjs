#!/usr/bin/env node

import { build as esbuild } from "esbuild";
import { createWriteStream } from "node:fs";
import {
  access,
  cp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import archiver from "archiver";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "src");
const BUILD = join(ROOT, "build");
const DIST = join(ROOT, "dist");
const MANIFEST_DIR = join(SOURCE, "manifest");
const EXTENSION_FILES = [
  "1x1_808080.png",
  "cached_arrow.png",
  "detectdarkmode.html",
  "detectdarkmode.js",
  "gray_h1.png",
  "gray_h2.png",
  "gray_h3.png",
  "gray_lock.png",
  "gray_question.png",
  "gray_unlock.png",
  "icon128.png",
  "icon16.png",
  "icon16_transparent.png",
  "options.html",
  "options.js",
  "popup.html",
  "popup.js",
  "prefetch.png",
  "serviceworker.png",
  "snip.png",
  "websocket.png",
  "generated_icons",
];
const BUNDLES = {
  background: ["iputil.js", "common.js", "background.js"],
  options: ["iputil.js", "common.js", "options.js"],
  popup: ["iputil.js", "common.js", "popup.js"],
};
const TARGETS = {
  chrome: {
    manifest: "chrome-manifest.json",
    archiveExtension: ".zip",
  },
  firefox: {
    manifest: "firefox-manifest.json",
    archiveExtension: ".xpi",
  },
};

function usage() {
  console.log("Usage: node scripts/build.mjs [chrome|firefox] [--clean|--check]");
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function readManifest(target) {
  const path = join(MANIFEST_DIR, TARGETS[target].manifest);
  return JSON.parse(await readFile(path, "utf8"));
}

async function copySourceFiles(output) {
  await Promise.all(EXTENSION_FILES.map(async (name) => {
    const source = join(SOURCE, name);
    const destination = join(output, name);
    await mkdir(dirname(destination), { recursive: true });
    await cp(source, destination, { recursive: true });
  }));
}

async function bundleJavaScript(output) {
  await Promise.all(Object.entries(BUNDLES).map(async ([name, files]) => {
    const contents = await Promise.all(files.map((file) =>
      readFile(join(SOURCE, file), "utf8")));
    await esbuild({
      stdin: {
        contents: contents.join("\n"),
        loader: "js",
        sourcefile: `${name}.js`,
        resolveDir: SOURCE,
      },
      bundle: false,
      format: "iife",
      target: ["chrome115", "firefox115"],
      platform: "browser",
      outfile: join(output, `${name}.js`),
      legalComments: "inline",
      sourcemap: false,
    });
  }));
}

async function patchHtmlScripts(output) {
  for (const name of ["options.html", "popup.html"]) {
    const path = join(output, name);
    const html = await readFile(path, "utf8");
    const patched = html
      .replace(/\s*<script[^>]+src=["']iputil\.js["'][^>]*><\/script>/g, "")
      .replace(/\s*<script[^>]+src=["']common\.js["'][^>]*><\/script>/g, "")
      .replace(/<script[^>]+src=["'](?:options|popup)\.js["'][^>]*><\/script>/g,
        (tag) => tag.replace(/src=["'][^"']+["']/, `src="${name.replace(".html", ".js")}"`));
    await writeFile(path, patched);
  }
}

async function zipDirectory(directory, archivePath) {
  await mkdir(dirname(archivePath), { recursive: true });
  const output = createWriteStream(archivePath);
  const archive = archiver("zip", { zlib: { level: 9 } });
  archive.directory(directory, false);
  const finished = pipeline(archive, output);
  await archive.finalize();
  await finished;
}

async function buildTarget(target) {
  const manifest = await readManifest(target);
  const output = join(DIST, target);
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await copySourceFiles(output);
  await bundleJavaScript(output);
  await patchHtmlScripts(output);
  await writeFile(join(output, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

  const archivePath = join(BUILD, `ipvfoo-${target}-v${manifest.version}${TARGETS[target].archiveExtension}`);
  await rm(archivePath, { force: true });
  await zipDirectory(output, archivePath);
  console.log(`Built ${target}: ${relative(ROOT, archivePath)}`);
}

async function checkSources() {
  for (const target of Object.keys(TARGETS)) {
    const manifest = await readManifest(target);
    if (manifest.manifest_version !== 3) {
      throw new Error(`${target} must use manifest_version 3`);
    }
    if (!(await exists(join(MANIFEST_DIR, TARGETS[target].manifest)))) {
      throw new Error(`Missing ${target} manifest`);
    }
  }
  console.log("Source checks passed.");
}

const args = new Set(process.argv.slice(2));
if (args.has("--clean")) {
  await Promise.all([rm(BUILD, { recursive: true, force: true }), rm(DIST, { recursive: true, force: true })]);
  console.log("Removed build and dist outputs.");
} else if (args.has("--check")) {
  await checkSources();
} else {
  const targets = Object.keys(TARGETS).filter((target) => args.size === 0 || args.has(target));
  if (!targets.length || [...args].some((arg) => !TARGETS[arg])) {
    usage();
    process.exitCode = 2;
  } else {
    await Promise.all(targets.map(buildTarget));
  }
}
