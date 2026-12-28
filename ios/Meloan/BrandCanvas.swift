import SwiftUI

/// Decorative, inert signature artwork. Every path uses smooth cubic curves.
/// Two independently masked corners leave the central reading area completely clean.
struct BrandCanvas: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast
    private var dark: Bool { colorScheme == .dark }
    private var paper: Color {
        dark ? Color(red: 0.065, green: 0.095, blue: 0.14) : Color(red: 0.961, green: 0.973, blue: 0.988)
    }
    private var tint: Color {
        dark ? Color(red: 0.47, green: 0.66, blue: 0.82) : Color(red: 0.30, green: 0.48, blue: 0.65)
    }
    var body: some View {
        GeometryReader { geo in
            let radius = min(geo.size.width * 0.80, geo.size.height * 0.42)
            ZStack {
                paper
                if !reduceTransparency && contrast != .increased {
                    LinearGradient(colors: [paper, paper, tint.opacity(dark ? 0.07 : 0.045)], startPoint: .top, endPoint: .bottomTrailing)
                    cornerArtwork(top: true)
                        .mask(RadialGradient(colors: [.white, .white.opacity(0.55), .clear], center: .topTrailing, startRadius: 0, endRadius: radius))
                    cornerArtwork(top: false)
                        .mask(RadialGradient(colors: [.white, .white.opacity(0.55), .clear], center: .bottomLeading, startRadius: 0, endRadius: radius))
                }
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
    private func cornerArtwork(top: Bool) -> some View {
        Canvas { context, size in
            let k = min(size.width / 390, size.height / 844) * (top ? 0.89 : 0.85)
            var shieldContext = context
            shieldContext.translateBy(x: top ? size.width * 0.87 : size.width * 0.12, y: top ? size.height * 0.097 : size.height * 0.924)
            shieldContext.rotate(by: .radians(top ? -0.15 : 0.13))
            shieldContext.scaleBy(x: k, y: k)
            shieldContext.translateBy(x: -195, y: -168)
            shieldContext.stroke(Self.shield, with: .color(tint.opacity(dark ? 0.26 : 0.23)), style: StrokeStyle(lineWidth: 1.15, lineCap: .round, lineJoin: .round))
            shieldContext.stroke(Self.clasp, with: .color(tint.opacity(dark ? 0.22 : 0.20)), style: StrokeStyle(lineWidth: 0.82, lineCap: .round, lineJoin: .round))

            var signature = context
            signature.translateBy(x: top ? size.width * 0.82 : size.width * 0.13, y: top ? size.height * 0.115 : size.height * 0.902)
            signature.rotate(by: .degrees(-19))
            let resolved = signature.resolve(Text("Meloan").font(.system(size: max(24, size.width * 0.095), weight: .semibold)).foregroundColor(tint.opacity(dark ? 0.16 : 0.14)))
            signature.draw(resolved, at: .zero)
        }
    }

    private static let shield = Path { p in
        p.move(to: CGPoint(x: 32, y: 28))
        p.addQuadCurve(to: CGPoint(x: 98, y: 32), control: CGPoint(x: 58, y: 20))
        p.addCurve(to: CGPoint(x: 297, y: 32), control1: CGPoint(x: 160, y: 49), control2: CGPoint(x: 234, y: 49))
        p.addCurve(to: CGPoint(x: 358, y: 45), control1: CGPoint(x: 331, y: 24), control2: CGPoint(x: 353, y: 18))
        p.addCurve(to: CGPoint(x: 359, y: 133), control1: CGPoint(x: 362, y: 75), control2: CGPoint(x: 359, y: 114))
        p.addCurve(to: CGPoint(x: 204, y: 318), control1: CGPoint(x: 357, y: 214), control2: CGPoint(x: 307, y: 272))
        p.addQuadCurve(to: CGPoint(x: 187, y: 318), control: CGPoint(x: 195, y: 324))
        p.addCurve(to: CGPoint(x: 32, y: 133), control1: CGPoint(x: 82, y: 274), control2: CGPoint(x: 34, y: 219))
        p.addQuadCurve(to: CGPoint(x: 32, y: 28), control: CGPoint(x: 30, y: 64))
        p.closeSubpath()
    }
    private static let clasp: Path = {
        var p = Path()
        func curve(_ x: CGFloat, _ y: CGFloat, _ a: CGFloat, _ b: CGFloat, _ c: CGFloat, _ d: CGFloat) {
            p.addCurve(to: CGPoint(x: x, y: y), control1: CGPoint(x: a, y: b), control2: CGPoint(x: c, y: d))
        }
        p.move(to: CGPoint(x: 91, y: 139))
        curve(187, 87, 130, 125, 153, 94)
        curve(251, 105, 210, 81, 232, 88)
        curve(339, 151, 277, 125, 307, 144)
        p.move(to: CGPoint(x: 97, y: 164))
        curve(171, 126, 130, 159, 149, 144)
        curve(224, 124, 188, 111, 206, 111)
        curve(286, 172, 245, 140, 262, 154)
        let fingers: [(CGFloat, CGFloat)] = [(111, 177), (139, 198), (165, 220)]
        for (x, y) in fingers {
            p.move(to: CGPoint(x: x, y: y))
            curve(x - 5, y + 28, x - 12, y + 7, x - 14, y + 22)
            curve(x + 26, y + 17, x + 5, y + 34, x + 19, y + 26)
            curve(x + 24, y - 1, x + 32, y + 10, x + 31, y + 3)
            curve(x, y, x + 17, y - 5, x + 7, y - 5)
            p.closeSubpath()
        }
        p.move(to: CGPoint(x: 204, y: 121))
        curve(277, 186, 232, 140, 271, 174)
        curve(260, 197, 281, 196, 269, 203)
        curve(215, 164, 243, 185, 231, 175)
        p.move(to: CGPoint(x: 214, y: 164))
        curve(253, 205, 230, 176, 251, 195)
        curve(237, 215, 256, 213, 246, 221)
        curve(196, 181, 224, 205, 208, 192)
        p.move(to: CGPoint(x: 195, y: 182))
        curve(237, 225, 214, 198, 236, 216)
        curve(219, 232, 237, 233, 226, 238)
        curve(187, 205, 207, 222, 197, 214)
        return p
    }()
}

/// Uses Apple's actual Liquid Glass when compiled with the iOS 26 SDK; older iOS uses
/// its native material. Avoid applying to the data cards.
struct SignatureGlass: ViewModifier {
    let selected: Bool
    @ViewBuilder func body(content: Content) -> some View {
#if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            content.glassEffect(.regular.interactive())
        } else {
            content.background(.regularMaterial, in: Capsule())
        }
#else
        content.background(.regularMaterial, in: Capsule())
#endif
    }
}
struct PrimaryAction: ViewModifier {
    @ViewBuilder func body(content: Content) -> some View {
#if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            content.buttonStyle(.glassProminent)
        } else {
            content.buttonStyle(.borderedProminent).buttonBorderShape(.capsule)
        }
#else
        content.buttonStyle(.borderedProminent).buttonBorderShape(.capsule)
#endif
    }
}
