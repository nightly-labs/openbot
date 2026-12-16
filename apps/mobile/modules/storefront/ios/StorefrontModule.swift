import ExpoModulesCore
import StoreKit

public class StorefrontModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OpenBotStorefront")

    AsyncFunction("getCountryCode") { () async -> String? in
      await Storefront.current?.countryCode
    }
  }
}
