// swift-tools-version: 6.0
import PackageDescription

// xtool links this library's @main AppDelegate into the application
// executable. The same Swift sources also build with the Xcode project.
let package = Package(
    name: "StradaIOS",
    platforms: [.iOS(.v17)],
    products: [.library(name: "StradaIOS", targets: ["StradaIOS"])],
    targets: [
        .target(
            name: "StradaIOS",
            path: "StradaIOS",
            exclude: ["Info.plist", "Assets.xcassets", "Web"],
            sources: ["AppDelegate.swift", "LoopbackServer.swift"]
        )
    ],
    swiftLanguageModes: [.v5]
)
