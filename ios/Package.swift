// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "MeloanCore", platforms: [.iOS(.v17), .macOS(.v13)], products: [.library(name: "MeloanCore", targets: ["MeloanCore"])], targets: [.target(name: "MeloanCore", path: "Core"), .testTarget(name: "MeloanCoreTests", dependencies: ["MeloanCore"], path: "Tests/MeloanCoreTests")])
