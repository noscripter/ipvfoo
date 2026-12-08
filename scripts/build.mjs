#!/usr/bin/env node

import { build as esbuild } from "esbuild";
import { zipSync } from "fflate";
import { readFile, writeFile } from "node:fs/promises";
import { mkdir, cp, rm, access, readdir } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "src");
const BUILD = join(ROOT, "build");
const DIST = join(ROOT, "dist");
const MANIFEST_DIR = join(SOURCE, "manifest");
const BUNDLES = {
  background: ["iputil.js", "common.js", "background.js"],
  options: ["iputil.js", "common.js", "options.js"],
  popup: ["iputil.js", "common.js", "popup.js"],
};
const BUNDLED_SOURCE_FILES = new Set(Object.values(BUNDLES).flat());
const EXCLUDED_SOURCE_FILES = new Set(["manifest", "manifest.json", ...BUNDLED_SOURCE_FILES]);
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
  async function copyDirectory(sourceDirectory, outputDirectory, prefix = "") {
    for (const entry of await readdir(sourceDirectory, { withFileTypes: true })) {
      const name = entry.name;
      if (!prefix && EXCLUDED_SOURCE_FILES.has(name)) {
        continue;
      }
      const source = join(sourceDirectory, name);
      const destination = join(outputDirectory, name);
      if (entry.isDirectory()) {
        await mkdir(destination, { recursive: true });
        await copyDirectory(source, destination, `${prefix}${name}/`);
      } else if (entry.isFile()) {
        await mkdir(dirname(destination), { recursive: true });
        await cp(source, destination);
      }
    }
  }
  await copyDirectory(SOURCE, output);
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
  const entries = {};
  async function collect(current, prefix = "") {
    for (const name of await readdir(current, { withFileTypes: true })) {
      const source = join(current, name.name);
      const archiveName = prefix ? `${prefix}/${name.name}` : name.name;
      if (name.isDirectory()) {
        await collect(source, archiveName);
      } else if (name.isFile()) {
        entries[archiveName] = new Uint8Array(await readFile(source));
      }
    }
  }
  await collect(directory);
  await mkdir(dirname(archivePath), { recursive: true });
  await writeFile(archivePath, zipSync(entries, {
    level: 9,
    mtime: new Date("1980-01-01T00:00:00Z"),
  }));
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
