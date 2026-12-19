import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { accessSync, copyFileSync, mkdirSync, realpathSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import {
  type BundledLibrary,
  bundledLibraryLicense,
  bundledLibraryLicenses,
  bundleMacDynamicLibraries,
} from "./mac-runtime-dylibs";
import { createRemoteDesktopSourceManifest, loadNativeRuntimeLock } from "./native-runtime-lock";

const platform =
  process.platform === "darwin" || process.platform === "win32" || process.platform === "linux"
    ? process.platform
    : null;
if (!platform) throw new Error("The remote desktop runtime supports macOS, Windows and Linux only.");
const architecture = process.arch === "arm64" ? "arm64" : process.arch === "x64" ? "x64" : null;
if (!architecture || (platform === "win32" && architecture !== "x64")) {
  throw new Error(`Unsupported remote desktop target: ${process.platform}-${process.arch}.`);
}
const tarExecutable =
  process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";

const LINUX_SUNSHINE_OPTIONS = [
  "-DBOOST_LOCALE_ENABLE_ICU=OFF",
  "-DCMAKE_BUILD_WITH_INSTALL_RPATH=ON",
  "-DCMAKE_INSTALL_RPATH=$ORIGIN/lib",
  "-DSUNSHINE_ENABLE_CUDA=OFF",
  "-DSUNSHINE_ENABLE_DRM=OFF",
  "-DSUNSHINE_ENABLE_KWIN=OFF",
  "-DSUNSHINE_ENABLE_PORTAL=OFF",
  "-DSUNSHINE_ENABLE_TRAY=OFF",
  "-DSUNSHINE_ENABLE_VAAPI=OFF",
  "-DSUNSHINE_ENABLE_VULKAN=OFF",
  "-DSUNSHINE_ENABLE_WAYLAND=OFF",
  "-DSUNSHINE_ENABLE_X11=ON",
];

const LINUX_BUNDLED_LIBRARIES: Readonly<Record<string, string>> = {
  "libminiupnpc.so.17": "libminiupnpc17",
};

const MOONLIGHT_VIEWER_ENTRIES = ["stream.js", "styles/index.js", "stream/pipeline/worker.js"];
const MOONLIGHT_PIPELINE_WORKER = "stream/pipeline/worker.js";
const MOONLIGHT_WORKER_URL = 'new URL("worker.js", import.meta.url)';

const lock = await loadNativeRuntimeLock();
const outputRoot = resolve("build/remote-desktop-runtime", platform, architecture);
const workRoot = await mkdtemp(join(tmpdir(), "openbot-remote-desktop-build-"));

try {
  const sunshineSource = await downloadAndExtract(
    lock.remoteDesktop.sunshine.sourceArchive,
    lock.remoteDesktop.sunshine.sourceSha256,
    join(workRoot, "sunshine"),
  );
  const moonlightSource = await downloadAndExtract(
    lock.remoteDesktop.moonlightWeb.sourceArchive,
    lock.remoteDesktop.moonlightWeb.sourceSha256,
    join(workRoot, "moonlight"),
  );
  await preparePinnedCheckout(sunshineSource, lock.remoteDesktop.sunshine, requiredSunshineSubmodules(platform));
  await preparePinnedCheckout(moonlightSource, lock.remoteDesktop.moonlightWeb);
  await prepareOpenBotSource(sunshineSource, lock.remoteDesktop.sunshine);
  await prepareOpenBotSource(moonlightSource, lock.remoteDesktop.moonlightWeb);
  auditNpmDependencies(sunshineSource);
  auditNpmDependencies(moonlightSource);

  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });
  await packageCorrespondingSource(sunshineSource, moonlightSource, lock);
  buildSunshine(sunshineSource, lock.remoteDesktop.sunshine.version, lock.remoteDesktop.sunshine.commit);
  buildMoonlight(moonlightSource);
  await bundleMoonlightViewer(join(moonlightSource, "dist"));

  const sunshineBinary = findSunshineBinary(sunshineSource);
  const executableSuffix = platform === "win32" ? ".exe" : "";
  if (platform === "darwin") {
    await cp(join(sunshineSource, "build-openbot", "Sunshine.app"), join(outputRoot, "Sunshine.app"), {
      recursive: true,
    });
  } else {
    await cp(sunshineBinary, join(outputRoot, `sunshine${executableSuffix}`));
  }
  if (platform === "win32") {
    await cp(join(sunshineSource, "src_assets/windows/assets/shaders"), join(outputRoot, "assets/shaders"), {
      recursive: true,
    });
  }
  await cp(
    join(moonlightSource, "target/release", `web-server${executableSuffix}`),
    join(outputRoot, `web-server${executableSuffix}`),
  );
  await cp(
    join(moonlightSource, "target/release", `streamer${executableSuffix}`),
    join(outputRoot, `streamer${executableSuffix}`),
  );
  await cp(join(moonlightSource, "dist"), join(outputRoot, "static"), { recursive: true });
  let bundledLibraries: BundledLibrary[] = [];
  if (platform === "darwin") {
    const bundled = bundleMacRuntimeDependencies(outputRoot);
    bundledLibraries = bundled.libraries;
    signMacRuntime(outputRoot, bundled.signTargets);
  }
  if (platform === "linux") bundledLibraries = bundleLinuxRuntimeDependencies(outputRoot);

  const licenses = resolve("build/remote-desktop-runtime/licenses");
  await mkdir(licenses, { recursive: true });
  await Promise.all([
    cp(join(sunshineSource, "LICENSE"), join(licenses, "Sunshine-GPL-3.0.txt")),
    cp(join(moonlightSource, "LICENSE"), join(licenses, "moonlight-web-stream-GPL-3.0.txt")),
    ...(platform === "linux" ? linuxLibraryLicenses(bundledLibraries) : bundledLibraryLicenses(bundledLibraries)).map(
      ({ file, source }) => cp(source, join(licenses, file)),
    ),
    writeFile(
      resolve("build/remote-desktop-runtime/source-manifest.json"),
      `${JSON.stringify(createRemoteDesktopSourceManifest(lock), null, 2)}\n`,
    ),
  ]);
  await writeChecksums(outputRoot);
  await writeChecksums(resolve("build/remote-desktop-runtime"), "DISTRIBUTION-SHA256SUMS.txt");
  console.log(`Built the pinned Sunshine and Moonlight Web runtime in ${outputRoot}`);
} finally {
  await rm(workRoot, { recursive: true, force: true });
}

async function packageCorrespondingSource(
  sunshineSource: string,
  moonlightSource: string,
  lock: Awaited<ReturnType<typeof loadNativeRuntimeLock>>,
): Promise<void> {
  const sourceOutput = resolve("build/remote-desktop-runtime/sources");
  await rm(sourceOutput, { recursive: true, force: true });
  await mkdir(sourceOutput, { recursive: true });
  const exclusions = [
    "--exclude=.git",
    "--exclude=node_modules",
    "--exclude=target",
    "--exclude=dist",
    "--exclude=build-openbot",
  ];
  execFileSync(
    tarExecutable,
    [
      "-czf",
      join(sourceOutput, `Sunshine-${lock.remoteDesktop.sunshine.version}-source.tar.gz`),
      ...exclusions,
      "-C",
      sunshineSource,
      ".",
    ],
    { stdio: "inherit" },
  );
  execFileSync(
    tarExecutable,
    [
      "-czf",
      join(sourceOutput, `moonlight-web-stream-${lock.remoteDesktop.moonlightWeb.version}-openbot-source.tar.gz`),
      ...exclusions,
      "-C",
      moonlightSource,
      ".",
    ],
    { stdio: "inherit" },
  );
  await cp(
    resolve(lock.remoteDesktop.sunshine.patch.path),
    join(sourceOutput, lock.remoteDesktop.sunshine.patch.path.split("/").at(-1) ?? "sunshine-openbot.patch"),
  );
  await cp(
    resolve(lock.remoteDesktop.moonlightWeb.patch.path),
    join(sourceOutput, lock.remoteDesktop.moonlightWeb.patch.path.split("/").at(-1) ?? "moonlight-openbot.patch"),
  );
  for (const vendored of lock.remoteDesktop.moonlightWeb.vendoredSources ?? []) {
    execFileSync(
      tarExecutable,
      [
        "-czf",
        join(sourceOutput, `${vendored.name}-${vendored.commit}-openbot-source.tar.gz`),
        ...exclusions,
        "-C",
        join(dirname(moonlightSource), vendored.name),
        ".",
      ],
      { stdio: "inherit" },
    );
    await cp(resolve(vendored.patch.path), join(sourceOutput, basename(vendored.patch.path)));
  }
  await writeFile(
    join(sourceOutput, "README.txt"),
    "These archives are the corresponding source used to build the bundled GPL-3.0 Sunshine and Moonlight Web programs. All archives already contain the OpenBot changes. Moonlight Web builds with the webrtc-rs archive: extract it next to the Moonlight Web source, in a directory named webrtc-rs. The separate patches show the OpenBot changes against the pinned upstream versions.\n",
  );
}

async function downloadAndExtract(url: string, expectedSha256: string, destination: string): Promise<string> {
  const archive = `${destination}.tar.gz`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Runtime source download failed with HTTP ${response.status}.`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== expectedSha256) throw new Error(`Runtime source checksum failed for ${url}.`);
  await writeFile(archive, bytes);
  await mkdir(destination, { recursive: true });
  execFileSync(tarExecutable, ["-xzf", archive, "--strip-components=1", "-C", destination], { stdio: "inherit" });
  return destination;
}

async function preparePinnedCheckout(
  source: string,
  runtime: { repository: string; commit: string; licenseSha256: string; submodules: Record<string, string> },
  requiredSubmodules: string[] = Object.keys(runtime.submodules),
): Promise<void> {
  if (sha256(await readFile(join(source, "LICENSE"))) !== runtime.licenseSha256) {
    throw new Error(`Runtime license checksum failed for ${runtime.repository}.`);
  }
  await rm(source, { recursive: true, force: true });
  execFileSync("git", ["clone", "--quiet", "--filter=blob:none", "--no-checkout", runtime.repository, source]);
  execFileSync("git", ["fetch", "--quiet", "--depth", "1", "origin", runtime.commit], { cwd: source });
  execFileSync("git", ["checkout", "--quiet", "--detach", "FETCH_HEAD"], { cwd: source });
  if (requiredSubmodules.length === 0) return;
  const rootSubmodules = requiredSubmodules.filter(
    (path) => !requiredSubmodules.some((candidate) => candidate !== path && path.startsWith(`${candidate}/`)),
  );
  execFileSync("git", ["submodule", "update", "--init", ...rootSubmodules], { cwd: source, stdio: "inherit" });
  for (const root of rootSubmodules) {
    const nested = requiredSubmodules
      .filter((path) => path.startsWith(`${root}/`))
      .map((path) => path.slice(root.length + 1));
    if (nested.length > 0) {
      execFileSync("git", ["submodule", "update", "--init", ...nested], { cwd: join(source, root), stdio: "inherit" });
    }
  }
  for (const path of requiredSubmodules) {
    const expectedCommit = runtime.submodules[path];
    if (!expectedCommit) throw new Error(`The required submodule is not pinned: ${path}.`);
    const actualCommit = execFileSync("git", ["-C", join(source, path), "rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim();
    if (actualCommit !== expectedCommit) throw new Error(`Unexpected submodule commit for ${path}.`);
  }
}

function requiredSunshineSubmodules(targetPlatform: "darwin" | "win32" | "linux"): string[] {
  const common = [
    "third-party/Simple-Web-Server",
    "third-party/build-deps",
    "third-party/googletest",
    "third-party/libdisplaydevice",
    "third-party/moonlight-common-c",
    "third-party/moonlight-common-c/enet",
    "third-party/moonlight-common-c/nanors/deps/simde",
    "third-party/nanors",
    "third-party/nv-codec-headers",
    "third-party/tray",
  ];
  if (targetPlatform === "darwin") return [...common, "third-party/TPCircularBuffer"];
  if (targetPlatform === "linux") return [...common, "third-party/glad", "third-party/inputtino"];
  return [...common, "third-party/ViGEmClient", "third-party/glad", "third-party/nvapi"];
}

function buildSunshine(source: string, version: string, commit: string): void {
  const build = join(source, "build-openbot");
  const generator = process.env.CMAKE_GENERATOR ?? (hasExecutable("ninja") ? "Ninja" : "Unix Makefiles");
  const buildEnvironment = {
    ...process.env,
    BRANCH: "master",
    BUILD_VERSION: version,
    COMMIT: commit,
    TAG: version,
  };
  execFileSync(
    "cmake",
    [
      "-S",
      source,
      "-B",
      build,
      "-G",
      generator,
      "-DCMAKE_BUILD_TYPE=Release",
      "-DBUILD_DOCS=OFF",
      "-DBUILD_TESTS=ON",
      "-DOPENBOT_SECURITY_TESTS=ON",
      "-DBUILD_WERROR=OFF",
      ...(platform === "linux" ? LINUX_SUNSHINE_OPTIONS : []),
    ],
    { env: buildEnvironment, stdio: "inherit" },
  );
  execFileSync("cmake", ["--build", build, "--config", "Release", "--parallel", "--target", "web-ui"], {
    stdio: "inherit",
  });
  execFileSync("cmake", ["--build", build, "--config", "Release", "--parallel", "--target", "sunshine"], {
    stdio: "inherit",
  });
  execFileSync("cmake", ["--build", build, "--config", "Release", "--parallel", "--target", "test_sunshine"], {
    stdio: "inherit",
  });
  const securityTests = join(build, "tests", platform === "win32" ? "test_sunshine.exe" : "test_sunshine");
  execFileSync(
    securityTests,
    [
      "--gtest_filter=InputPacketValidationTest.*:ControlPacketTests.*:CryptoTest.*:ClientAuthorizationTest.*:PairingSessionRegistryTest.*:ConfigHttpTest.Pairing*:PairingTest.*",
    ],
    {
      cwd: join(build, "tests"),
      stdio: "inherit",
    },
  );
  if (platform === "darwin") {
    execFileSync("cmake", ["--build", build, "--config", "Release", "--target", "openbot-setup-test"], {
      stdio: "inherit",
    });
    execFileSync(join(build, "openbot-setup-test"), [], { stdio: "inherit" });
  }
}

function buildMoonlight(source: string): void {
  execFileSync("npm", ["ci"], { cwd: source, stdio: "inherit" });
  execFileSync("npm", ["run", "build"], { cwd: source, stdio: "inherit" });
  execFileSync("cargo", ["build", "--locked", "--release"], {
    cwd: source,
    env: moonlightCargoEnvironment(),
    stdio: "inherit",
  });
}

async function bundleMoonlightViewer(dist: string): Promise<void> {
  const bundles = await Promise.all(
    MOONLIGHT_VIEWER_ENTRIES.map(async (entry) => ({ entry, code: await bundleMoonlightViewerEntry(dist, entry) })),
  );
  await Promise.all(bundles.map(({ entry, code }) => writeFile(join(dist, entry), code)));
}

async function bundleMoonlightViewerEntry(dist: string, entry: string): Promise<string> {
  const outputDirectory = dirname(join(dist, entry));
  const fromOutput = (path: string) => {
    const relativePath = relative(outputDirectory, join(dist, path)).split(sep).join("/");
    return relativePath.startsWith(".") ? relativePath : `./${relativePath}`;
  };
  const result = await Bun.build({
    entrypoints: [join(dist, entry)],
    target: "browser",
    format: "esm",
    splitting: false,
    minify: { whitespace: false, syntax: false, identifiers: false, keepNames: true },
    throw: true,
    plugins: [
      {
        name: "openbot-moonlight-viewer",
        setup(build) {
          build.onResolve({ filter: /^\.{1,2}\/(\.\.\/)*config\.js$/ }, ({ path, importer }) =>
            resolve(dirname(importer), path) === join(dist, "config.js")
              ? { path: fromOutput("config.js"), external: true }
              : undefined,
          );
          build.onResolve({ filter: /libopenh264\/decoder\.js$/ }, () => ({
            path: fromOutput("libopenh264/decoder.js"),
            external: true,
          }));
          build.onLoad({ filter: /stream[\\/]pipeline[\\/]worker_pipe\.js$/ }, async ({ path }) => {
            const code = await readFile(path, "utf8");
            if (!code.includes(MOONLIGHT_WORKER_URL)) {
              throw new Error("The Moonlight viewer no longer starts its pipeline worker from worker.js.");
            }
            const workerUrl = `new URL(${JSON.stringify(fromOutput(MOONLIGHT_PIPELINE_WORKER))}, import.meta.url)`;
            return { contents: code.replace(MOONLIGHT_WORKER_URL, workerUrl), loader: "js" };
          });
        },
      },
    ],
  });
  const [output] = result.outputs;
  if (result.outputs.length !== 1 || !output)
    throw new Error(`The Moonlight viewer bundle for ${entry} is not one file.`);
  const buildDirectory = relative(process.cwd(), dist);
  let code = await output.text();
  for (const prefix of new Set([`${buildDirectory}${sep}`, `${buildDirectory.split(sep).join("/")}/`])) {
    code = code.replaceAll(`// ${prefix}`, "// ");
  }
  return code;
}

function moonlightCargoEnvironment(): NodeJS.ProcessEnv {
  if (platform !== "darwin" || architecture !== "x64") return process.env;
  const resourceDirectory = execFileSync("xcrun", ["clang", "-print-resource-dir"], { encoding: "utf8" }).trim();
  const runtimeLibrary = join(resourceDirectory, "lib", "darwin", "libclang_rt.osx.a");
  accessSync(runtimeLibrary);
  const variable = "CARGO_TARGET_X86_64_APPLE_DARWIN_RUSTFLAGS";
  const flags = [process.env[variable], `-C link-arg=${runtimeLibrary}`].filter(Boolean).join(" ");
  return { ...process.env, [variable]: flags };
}

async function applyOpenBotPatch(source: string, entry: { path: string; sha256: string }): Promise<void> {
  const patch = resolve(entry.path);
  if (sha256(await readFile(patch)) !== entry.sha256) {
    throw new Error(`Runtime patch checksum failed for ${entry.path}.`);
  }
  execFileSync("git", ["apply", "--check", patch], { cwd: source, stdio: "inherit" });
  execFileSync("git", ["apply", patch], { cwd: source, stdio: "inherit" });
}

async function prepareOpenBotSource(
  source: string,
  runtime: Awaited<ReturnType<typeof loadNativeRuntimeLock>>["remoteDesktop"]["sunshine"],
): Promise<void> {
  if (runtime.sourceMode === "upstream-with-patch") {
    await applyOpenBotPatch(source, runtime.patch);
    await applyRuntimeOverrides(source, runtime.overrides);
  } else if (runtime.overrides.length > 0) {
    throw new Error(`The OpenBot fork must include its overrides: ${runtime.repository}.`);
  }
  await prepareVendoredSources(source, runtime.vendoredSources ?? []);
}

type VendoredSource = NonNullable<
  Awaited<ReturnType<typeof loadNativeRuntimeLock>>["remoteDesktop"]["moonlightWeb"]["vendoredSources"]
>[number];

async function prepareVendoredSources(source: string, entries: VendoredSource[]): Promise<void> {
  for (const entry of entries) {
    const destination = await downloadAndExtract(
      entry.sourceArchive,
      entry.sourceSha256,
      join(dirname(source), entry.name),
    );
    await applyOpenBotPatch(destination, entry.patch);
  }
}

async function applyRuntimeOverrides(
  sourceRoot: string,
  entries: Array<{ source: string; destination: string; sha256: string }>,
): Promise<void> {
  for (const entry of entries) {
    const source = resolve(entry.source);
    if (sha256(await readFile(source)) !== entry.sha256) {
      throw new Error(`Runtime override checksum failed for ${entry.source}.`);
    }
    const destination = join(sourceRoot, ...entry.destination.split("/"));
    await mkdir(dirname(destination), { recursive: true });
    await cp(source, destination);
  }
}

function auditNpmDependencies(source: string): void {
  execFileSync("npm", ["audit", "--audit-level=high"], { cwd: source, stdio: "inherit" });
}

function bundleMacRuntimeDependencies(root: string): { libraries: BundledLibrary[]; signTargets: string[] } {
  const app = join(root, "Sunshine.app", "Contents");
  const inBundle = bundleMacDynamicLibraries(join(app, "MacOS", "Sunshine"), join(app, "Frameworks"));
  const besideExecutables = ["web-server", "streamer"].flatMap((executable) =>
    bundleMacDynamicLibraries(join(root, executable), join(root, "lib")),
  );
  return {
    libraries: [...inBundle, ...besideExecutables],
    signTargets: besideExecutables.map((library) => library.path),
  };
}

function bundleLinuxRuntimeDependencies(root: string): BundledLibrary[] {
  const libraries: BundledLibrary[] = [];
  for (const line of execFileSync("ldd", [join(root, "sunshine")], { encoding: "utf8" }).split("\n")) {
    const [, name, load] = /^\s*(\S+) => (\/\S+)/.exec(line) ?? [];
    if (!name || !load || !LINUX_BUNDLED_LIBRARIES[name]) continue;
    const path = join(root, "lib", name);
    const origin = realpathSync(load);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(origin, path);
    libraries.push({ name, path, origin });
  }
  const missing = Object.keys(LINUX_BUNDLED_LIBRARIES).filter(
    (name) => !libraries.some((library) => library.name === name),
  );
  if (missing.length > 0) throw new Error(`Sunshine does not load ${missing.join(", ")}, so it cannot be bundled.`);
  return libraries;
}

// Debian keeps the licence of a package in /usr/share/doc/<package>/copyright.
function linuxLibraryLicenses(libraries: readonly BundledLibrary[]): { file: string; source: string }[] {
  return libraries.map((library) => {
    const entry = bundledLibraryLicense(library.name);
    if (!entry) throw new Error(`${library.name} would ship in the runtime with no licence recorded for it.`);
    return { file: entry.license, source: `/usr/share/doc/${LINUX_BUNDLED_LIBRARIES[library.name]}/copyright` };
  });
}

function signMacRuntime(root: string, bundledLibraries: string[] = []): void {
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", join(root, "Sunshine.app")], {
    stdio: "inherit",
  });
  for (const target of [...new Set(bundledLibraries), ...["web-server", "streamer"].map((name) => join(root, name))]) {
    execFileSync("codesign", ["--force", "--sign", "-", target], { stdio: "inherit" });
  }
}

function findSunshineBinary(source: string): string {
  const suffix = platform === "win32" ? ".exe" : "";
  const candidates = [
    join(source, "build-openbot", `sunshine${suffix}`),
    join(source, "build-openbot", "sunshine", `sunshine${suffix}`),
    join(source, "build-openbot", "Release", `sunshine${suffix}`),
    join(source, "build-openbot", "Sunshine.app", "Contents", "MacOS", "Sunshine"),
  ];
  for (const candidate of candidates) {
    try {
      accessSync(candidate);
      return candidate;
    } catch {}
  }
  throw new Error("The Sunshine build did not produce its executable.");
}

function hasExecutable(name: string): boolean {
  try {
    execFileSync(platform === "win32" ? "where" : "which", [name], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function writeChecksums(root: string, fileName = "SHA256SUMS.txt"): Promise<void> {
  const names = (await listFiles(root)).filter((name) => name !== fileName);
  const lines = await Promise.all(
    names.map(async (name) => `${sha256(await readFile(join(root, ...name.split("/"))))}  ${name}`),
  );
  await writeFile(join(root, fileName), `${lines.join("\n")}\n`);
}

async function listFiles(root: string, prefix = ""): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(join(root, ...prefix.split("/").filter(Boolean)), { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...(await listFiles(root, relativePath)));
    else files.push(relativePath);
  }
  return files.sort();
}

function sha256(value: Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}
