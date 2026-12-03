{
  lib,
  stdenv,
  fetchFromGitHub,
  fetchzip,
  autoPatchelfHook,
  autoAddDriverRunpath,
  buildNpmPackage,
  cmake,
  ninja,
  pkg-config,
  python3,
  wayland-scanner,
  shaderc,
  avahi,
  boost,
  curl,
  glib,
  libcap,
  libdrm,
  libepoxy,
  libevdev,
  libffi,
  libgbm,
  libglvnd,
  libopus,
  libpulseaudio,
  libva,
  libvdpau,
  libx11,
  libxcb,
  libxdmcp,
  libxfixes,
  libxi,
  libxkbcommon,
  libxrandr,
  libxtst,
  miniupnpc,
  nlohmann_json,
  numactl,
  openssl,
  pcre2,
  pipewire,
  svt-av1,
  vulkan-loader,
  wayland,
}:
let
  version = "2026.516.143833";
  rev = "14ffa6fdaa53f7b51512be2b3d24f3939695403c";
  buildDepsTag = "v2026.516.30821";
  ffmpegArch =
    {
      x86_64-linux = "Linux-x86_64";
      aarch64-linux = "Linux-aarch64";
    }
    .${stdenv.hostPlatform.system}
      or (throw "openbot-sunshine: unsupported system ${stdenv.hostPlatform.system}");

  ffmpegPrebuilt = fetchzip {
    url = "https://github.com/LizardByte/build-deps/releases/download/${buildDepsTag}/${ffmpegArch}-ffmpeg.tar.gz";
    hash =
      {
        x86_64-linux = "sha256-VT+4qP2FaizCoIBBbBkzbYw4YOvGhuBUoZxWL0IYVZo=";
        aarch64-linux = "sha256-X5v/GsJy8G3/LHW/8s0VAS0Vegr7JhZSqYotXL/s81o=";
      }
      .${stdenv.hostPlatform.system};
  };

  src = fetchFromGitHub {
    owner = "LizardByte";
    repo = "Sunshine";
    inherit rev;
    hash = "sha256-3yuhOyW1Rqz4ddZ40z2ZzpAReZQFva0SL595XrnFB60=";
    fetchSubmodules = true;
  };

  patches = [
    ../vendor/remote-desktop/patches/sunshine-v2026.516.143833-openbot.patch
  ];

  ui = buildNpmPackage {
    pname = "openbot-sunshine-ui";
    inherit version src patches;
    npmDepsHash = "sha256-OEg24/kE9NT7lnfvZ/I39XwW0gb+t2oAUwXlpWGJrbM=";

    installPhase = ''
      runHook preInstall
      mkdir -p "$out"
      cp -a build "$out"/
      runHook postInstall
    '';
  };
in
stdenv.mkDerivation {
  pname = "openbot-sunshine";
  inherit version src patches;

  __structuredAttrs = true;
  strictDeps = true;

  postPatch = ''
    substituteInPlace cmake/targets/common.cmake \
      --replace-fail 'find_program(NPM npm REQUIRED)' ""
    sed -i -E 's/set\(BOOST_VERSION "[^"]*"\)/set(BOOST_VERSION "${boost.version}")/' \
      cmake/dependencies/Boost_Sunshine.cmake
    echo 'set(FETCH_CONTENT_BOOST_USED TRUE)' >> cmake/dependencies/Boost_Sunshine.cmake
    substituteInPlace cmake/packaging/linux.cmake \
      --replace-fail 'find_package(Systemd)' "" \
      --replace-fail 'find_package(Udev)' ""
  '';

  nativeBuildInputs = [
    cmake
    ninja
    pkg-config
    (python3.withPackages (ps: [
      ps.jinja2
      ps.setuptools
    ]))
    wayland-scanner
    shaderc
    autoPatchelfHook
    autoAddDriverRunpath
  ];

  buildInputs = [
    avahi
    boost
    curl
    glib
    libcap
    libdrm
    libepoxy
    libevdev
    libffi
    libgbm
    libglvnd
    libopus
    libpulseaudio
    libva
    libvdpau
    libx11
    libxcb
    libxdmcp
    libxfixes
    libxi
    libxkbcommon
    libxrandr
    libxtst
    miniupnpc
    nlohmann_json
    numactl
    openssl
    pcre2
    pipewire
    svt-av1
    vulkan-loader
    wayland
  ];

  runtimeDependencies = [
    avahi
    libdrm
    libgbm
    libglvnd
    libva
    libx11
    libxcb
    libxfixes
    libxrandr
    libxtst
    pipewire
    vulkan-loader
    wayland
  ];

  cmakeFlags = [
    "-Wno-dev"
    (lib.cmakeBool "BOOST_USE_STATIC" false)
    (lib.cmakeBool "BOOST_LOCALE_ENABLE_ICU" false)
    (lib.cmakeBool "BUILD_DOCS" false)
    (lib.cmakeBool "BUILD_TESTS" false)
    (lib.cmakeBool "BUILD_WERROR" false)
    (lib.cmakeBool "SUNSHINE_ENABLE_CUDA" false)
    (lib.cmakeBool "SUNSHINE_ENABLE_DRM" true)
    (lib.cmakeBool "SUNSHINE_ENABLE_KWIN" false)
    (lib.cmakeBool "SUNSHINE_ENABLE_PORTAL" true)
    (lib.cmakeBool "SUNSHINE_ENABLE_TRAY" false)
    (lib.cmakeBool "SUNSHINE_ENABLE_VAAPI" true)
    (lib.cmakeBool "SUNSHINE_ENABLE_VULKAN" true)
    (lib.cmakeBool "SUNSHINE_ENABLE_WAYLAND" true)
    (lib.cmakeBool "SUNSHINE_ENABLE_X11" true)
    (lib.cmakeFeature "FFMPEG_PREPARED_BINARIES" "${ffmpegPrebuilt}")
    (lib.cmakeBool "GLAD_SKIP_PIP_INSTALL" true)
    (lib.cmakeBool "UDEV_FOUND" true)
    (lib.cmakeBool "SYSTEMD_FOUND" true)
    (lib.cmakeFeature "UDEV_RULES_INSTALL_DIR" "lib/udev/rules.d")
    (lib.cmakeFeature "SYSTEMD_USER_UNIT_INSTALL_DIR" "lib/systemd/user")
    (lib.cmakeFeature "SYSTEMD_MODULES_LOAD_DIR" "lib/modules-load.d")
    (lib.cmakeFeature "SUNSHINE_ASSETS_DIR" "share/sunshine")
    (lib.cmakeFeature "SUNSHINE_EXECUTABLE_PATH" "${placeholder "out"}/bin/sunshine")
  ];

  env = {
    BUILD_VERSION = "v${version}";
    BRANCH = "master";
    COMMIT = rev;
    TAG = "v${version}";
  };

  preBuild = ''
    cp -r ${ui}/build ../
  '';

  ninjaFlags = [ "sunshine" ];

  installPhase = ''
    runHook preInstall
    cmake --install .
    runHook postInstall
  '';

  meta = {
    description = "OpenBot-patched Sunshine remote desktop host";
    homepage = "https://github.com/LizardByte/Sunshine";
    license = lib.licenses.gpl3Only;
    platforms = [
      "x86_64-linux"
      "aarch64-linux"
    ];
    mainProgram = "sunshine";
  };
}
