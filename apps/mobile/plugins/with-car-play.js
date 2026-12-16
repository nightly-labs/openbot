const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod, withEntitlementsPlist, withInfoPlist } = require("expo/config-plugins");

const ENTITLEMENT = "com.apple.developer.carplay-voice-based-conversation";
const CAR_PLAY_ROLE = "CPTemplateApplicationSceneSessionRoleApplication";
const CAR_PLAY_SCENE = {
  UISceneClassName: "CPTemplateApplicationScene",
  UISceneConfigurationName: "CarPlay",
  UISceneDelegateClassName: "OpenBotCarPlaySceneDelegate",
};
const MARKER = "OpenBotHeadlessReact";
const CLASS_LINE = "class SceneDelegate: ExpoAppSceneDelegate {";

const ADOPTING_OVERRIDE = `
  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene, let rootView = OpenBotHeadlessReact.adopt() else {
      OpenBotHeadlessReact.phoneStarted = true
      super.scene(scene, willConnectTo: session, options: connectionOptions)
      return
    }
    let window = UIWindow(windowScene: windowScene)
    self.window = window
    let appDelegate = UIApplication.shared.delegate as? AppDelegate
    appDelegate?.window = window
    let controller = appDelegate?.reactNativeDelegate?.createRootViewController() ?? UIViewController()
    if let delegate = appDelegate?.reactNativeDelegate {
      delegate.setRootView(rootView, toRootViewController: controller)
    } else {
      controller.view = rootView
    }
    window.rootViewController = controller
    window.makeKeyAndVisible()
    if !connectionOptions.urlContexts.isEmpty {
      self.scene(scene, openURLContexts: connectionOptions.urlContexts)
    }
    for activity in connectionOptions.userActivities {
      self.scene(scene, continue: activity)
    }
    if let shortcutItem = connectionOptions.shortcutItem {
      self.windowScene(windowScene, performActionFor: shortcutItem) { _ in }
    }
  }
`;

const HEADLESS_REACT = `
@MainActor
@objc(OpenBotHeadlessReact)
final class OpenBotHeadlessReact: NSObject {
  static var phoneStarted = false
  private static var rootView: UIView?

  @objc static func start() {
    guard !phoneStarted, rootView == nil,
      let provider = UIApplication.shared.delegate as? ExpoReactNativeFactoryProvider,
      let factory = provider.reactNativeFactory
    else { return }
    let name = provider.reactNativeFactoryModuleName
    if let devMenu = factory.devMenuConfiguration {
      rootView = factory.rootViewFactory.view(
        withModuleName: name,
        initialProperties: nil,
        launchOptions: nil,
        bundleConfiguration: factory.bundleConfiguration,
        devMenuConfiguration: devMenu
      )
    } else {
      rootView = factory.rootViewFactory.view(withModuleName: name, initialProperties: nil, launchOptions: nil)
    }
  }

  static func adopt() -> UIView? {
    let view = rootView
    rootView = nil
    phoneStarted = true
    return view
  }
}
`;

function patchSceneDelegate(source) {
  if (source.includes(MARKER)) return source;
  if (!source.includes(CLASS_LINE)) {
    throw new Error("The CarPlay plugin did not find the SceneDelegate class of the Expo template.");
  }
  const withReact = /^import React$/m.test(source) ? source : source.replace(/^(.*import Expo\n)/m, "$1import React\n");
  return `${withReact.replace(CLASS_LINE, `${CLASS_LINE}${ADOPTING_OVERRIDE}`)}${HEADLESS_REACT}`;
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withCarPlayScene = (config) =>
  withInfoPlist(config, (mod) => {
    const manifest = mod.modResults.UIApplicationSceneManifest ?? {};
    const configurations = manifest.UISceneConfigurations ?? {};
    mod.modResults.UIApplicationSceneManifest = {
      ...manifest,
      UISceneConfigurations: { ...configurations, [CAR_PLAY_ROLE]: [CAR_PLAY_SCENE] },
    };
    return mod;
  });

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withCarPlayEntitlement = (config) =>
  withEntitlementsPlist(config, (mod) => {
    mod.modResults[ENTITLEMENT] = true;
    return mod;
  });

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withHeadlessReact = (config) =>
  withDangerousMod(config, [
    "ios",
    (mod) => {
      const file = path.join(
        mod.modRequest.platformProjectRoot,
        mod.modRequest.projectName ?? "",
        "SceneDelegate.swift",
      );
      if (!fs.existsSync(file)) {
        throw new Error("The CarPlay plugin did not find SceneDelegate.swift in the iOS project.");
      }
      fs.writeFileSync(file, patchSceneDelegate(fs.readFileSync(file, "utf8")));
      return mod;
    },
  ]);

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) => withHeadlessReact(withCarPlayEntitlement(withCarPlayScene(config)));
module.exports.patchSceneDelegate = patchSceneDelegate;
