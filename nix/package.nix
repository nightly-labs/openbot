{
  lib,
  callPackage,
  stdenv,
  stdenvNoCC,
  fetchurl,
  appimageTools,
  asar,
  autoPatchelfHook,
  autoAddDriverRunpath,
  makeBinaryWrapper,
  makeWrapper,
  nodejs,
  unzip,
  alsa-lib,
  at-spi2-atk,
  at-spi2-core,
  bubblewrap,
  cairo,
  coreutils,
  cups,
  curl,
  dbus,
  expat,
  glib,
  gtk3,
  libappindicator-gtk3,
  libdrm,
  libgbm,
  libglvnd,
  libnotify,
  libpulseaudio,
  libsecret,
  libva,
  libx11,
  libxcb,
  libxcomposite,
  libxdamage,
  libxext,
  libxfixes,
  libxi,
  libxkbcommon,
  libxrandr,
  libxscrnsaver,
  libxtst,
  nspr,
  nss,
  pango,
  pipewire,
  socat,
  systemdLibs,
  vulkan-loader,
  wayland,
  xdg-utils,
  sources,
}:

let
  pname = "openbot";
  inherit (sources) version;
  system = stdenvNoCC.hostPlatform.system;
  asset = sources.assets.${system} or (throw "OpenBot has no release for ${system}");

  src = fetchurl {
    url = "https://github.com/nightly-labs/openbot/releases/download/v${version}/${asset.name}";
    inherit (asset) hash;
  };

  meta = {
    description = "Local-first multi-agent desktop workspace for Codex, Claude, Grok and other coding agents";
    homepage = "https://github.com/nightly-labs/openbot";
    changelog = "https://github.com/nightly-labs/openbot/releases/tag/v${version}";
    license = {
      shortName = "polyform-nc-10";
      fullName = "PolyForm Noncommercial License 1.0.0";
      spdxId = "PolyForm-Noncommercial-1.0.0";
      url = "https://polyformproject.org/licenses/noncommercial/1.0.0/";
      free = false;
      redistributable = false;
    };
    sourceProvenance = [ lib.sourceTypes.binaryNativeCode ];
    platforms = builtins.attrNames sources.assets;
    mainProgram = "openbot";
  };

  linuxArch =
    {
      x86_64-linux = "x64";
      aarch64-linux = "arm64";
    }
    .${system} or (throw "OpenBot has no Linux architecture mapping for ${system}");

  openbotSunshine = callPackage ./sunshine.nix { };

  contents = appimageTools.extract {
    inherit pname version src;
  };

  linuxRuntimeLibs = [
    alsa-lib
    at-spi2-atk
    at-spi2-core
    cairo
    cups
    dbus
    expat
    glib
    gtk3
    libappindicator-gtk3
    libdrm
    libgbm
    libglvnd
    libnotify
    libpulseaudio
    libsecret
    libva
    libx11
    libxcb
    libxcomposite
    libxdamage
    libxext
    libxfixes
    libxi
    libxkbcommon
    libxrandr
    libxscrnsaver
    libxtst
    nspr
    nss
    pango
    pipewire
    stdenv.cc.cc.lib
    systemdLibs
    vulkan-loader
    wayland
  ];

  linuxRuntimeBins = [
    bubblewrap
    coreutils
    curl
    socat
    xdg-utils
  ];

  linux = stdenv.mkDerivation {
    inherit pname version meta;

    dontUnpack = true;
    dontConfigure = true;
    dontBuild = true;

    nativeBuildInputs = [
      asar
      autoPatchelfHook
      autoAddDriverRunpath
      makeWrapper
      nodejs
    ];

    buildInputs = linuxRuntimeLibs;

    autoPatchelfIgnoreMissingDeps = [
      "libc.musl-*.so.1"
    ];

    installPhase = ''
      runHook preInstall

      appdir="$out/libexec/openbot"
      mkdir -p "$appdir"
      cp -a "${contents}/." "$appdir/"
      chmod -R u+w "$appdir"

      rm -rf "$appdir/AppRun" "$appdir/usr/lib"

      runtimeDir="$appdir/resources/remote-desktop-runtime/linux/${linuxArch}"
      if [ -d "$runtimeDir" ]; then
        rm -f "$runtimeDir/sunshine" "$runtimeDir/lib/libminiupnpc.so.17"
        rmdir "$runtimeDir/lib" 2>/dev/null || true
        ln -s "${openbotSunshine}/bin/sunshine" "$runtimeDir/sunshine"
        printf '{"wayland":true,"hardwareEncoder":true}\n' > "$runtimeDir/capabilities.json"
      fi

      asarWork="$(mktemp -d)"
      asar extract "$appdir/resources/app.asar" "$asarWork/app"
      origHash="$(sha256sum "$asarWork/app/out/main/index.js" | cut -d' ' -f1)"
      node ${./patch-asar.mjs} "$asarWork/app/out/main/index.js"
      newHash="$(sha256sum "$asarWork/app/out/main/index.js" | cut -d' ' -f1)"
      if [ "$origHash" != "$newHash" ]; then
        rm -rf "$appdir/resources/app.asar" "$appdir/resources/app.asar.unpacked"
        asar pack \
          --unpack "{*.node,agent-database-host.js,process-launcher-host.js,voice-speech-host.js,voice-transcription-host.js}" \
          --unpack-dir "{node_modules/effect,node_modules/@koromix/koffi-*,node_modules/@lydell/node-pty*}" \
          "$asarWork/app" "$appdir/resources/app.asar"
      fi
      rm -rf "$asarWork"

      install -Dm444 "$appdir/openbot.desktop" "$out/share/applications/openbot.desktop"
      substituteInPlace "$out/share/applications/openbot.desktop" \
        --replace-fail 'Exec=AppRun' 'Exec=openbot'
      install -Dm444 "$appdir/openbot.png" "$out/share/pixmaps/openbot.png"

      makeWrapper "$appdir/openbot" "$out/bin/openbot" \
        --prefix PATH : "${lib.makeBinPath linuxRuntimeBins}" \
        --prefix LD_LIBRARY_PATH : "${lib.makeLibraryPath linuxRuntimeLibs}"

      runHook postInstall
    '';

    preFixup = ''
      addAutoPatchelfSearchPath "$out/libexec/openbot"
      addAutoPatchelfSearchPath "$out/libexec/openbot/resources/voice/runtime"
    '';
  };

  darwin = stdenvNoCC.mkDerivation {
    inherit
      pname
      version
      src
      meta
      ;

    nativeBuildInputs = [
      makeBinaryWrapper
      unzip
    ];

    sourceRoot = ".";

    dontConfigure = true;
    dontBuild = true;
    dontFixup = true;

    installPhase = ''
      runHook preInstall
      mkdir -p $out/Applications
      cp -R OpenBot.app $out/Applications/
      makeWrapper $out/Applications/OpenBot.app/Contents/MacOS/OpenBot $out/bin/openbot
      runHook postInstall
    '';
  };
in
if stdenvNoCC.hostPlatform.isDarwin then darwin else linux
