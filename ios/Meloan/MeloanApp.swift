import SwiftUI
import LocalAuthentication
import UserNotifications
import UIKit

@main
struct MeloanApp: App {
    @StateObject private var store = DemoStore()
    var body: some Scene {
        WindowGroup { RootView().environmentObject(store).tint(.meloanBlue) }
    }
}

extension Color {
    static let meloanBlue = Color(red: 0.02, green: 0.48, blue: 0.77)
    static let meloanNavy = Color(red: 0.078, green: 0.161, blue: 0.247)
}
extension Int64 {
    var rubles: String {
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: "ru_RU")
        formatter.numberStyle = .currency
        formatter.currencyCode = "RUB"
        formatter.currencySymbol = "₽"
        formatter.maximumFractionDigits = self % 100 == 0 ? 0 : 2
        formatter.minimumFractionDigits = self % 100 == 0 ? 0 : 2
        return formatter.string(from: NSNumber(value: Double(self) / 100)) ?? "\(Double(self) / 100) ₽"
    }
}
extension LoanTerms {
    var rateLabel: String {
        let f = NumberFormatter()
        f.locale = Locale(identifier: "ru_RU")
        f.maximumFractionDigits = 2
        return "\(f.string(from: NSNumber(value: annualRate)) ?? "0")% годовых"
    }
}
struct DemoEvent: Identifiable {
    let id = UUID()
    let title: String
    let subtitle: String
    let symbol: String
    let date = Date()
}
@MainActor final class DemoStore: ObservableObject {
    @Published var loans: [DemoLoan] = []
    @Published var events: [DemoEvent] = []
    @Published var role: LoanRole = .lender
    @Published var lastMessage: String?
    @Published var locked = false
    @AppStorage("meloan.demo.localLock") var localLock = false
    private let testing = ProcessInfo.processInfo.arguments.contains("-meloan-ui-test")
    init() {
        let now = Date()
        if let terms = try? LoanTerms(principal: 120_000_00, annualRateBasisPoints: 1800, months: 12),
           let start = Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: 9, day: 15)) {
            loans.append(DemoLoan(id: UUID(uuidString: "00000000-0000-0000-0000-000000000001") ?? UUID(), name: "Алексей", role: .lender, terms: terms, startDate: start, paidCount: 3, paymentReported: true))
        }
        if let terms = try? LoanTerms(principal: 7_500_00, annualRateBasisPoints: 0, months: 3) {
            loans.append(DemoLoan(name: "Елена", role: .lender, terms: terms, startDate: now, paidCount: 2))
        }
        if let terms = try? LoanTerms(principal: 60_000_00, annualRateBasisPoints: 1200, months: 6) {
            loans.append(DemoLoan(name: "Иван", role: .borrower, terms: terms, startDate: now, paidCount: 1))
        }
        events = [
            DemoEvent(title: "Поступило сообщение об оплате", subtitle: "Алексей · требуется подтверждение", symbol: "checkmark.circle"),
            DemoEvent(title: "Скоро платёж", subtitle: "Пример напоминания за 3 дня", symbol: "calendar"),
            DemoEvent(title: "Платёж подтверждён", subtitle: "Пример события в истории", symbol: "checkmark.seal")
        ]
        if !testing && localLock { locked = true }
    }
    func loan(_ id: UUID) -> DemoLoan? { loans.first { $0.id == id } }
    func add(name: String, terms: LoanTerms, role: LoanRole) -> UUID {
        let loan = DemoLoan(name: name, role: role, terms: terms, startDate: Date())
        loans.append(loan)
        events.insert(DemoEvent(title: "Создан пример займа", subtitle: name, symbol: "doc.badge.plus"), at: 0)
        return loan.id
    }
    @discardableResult func payment(_ id: UUID, confirm: Bool) -> Bool {
        guard let i = loans.firstIndex(where: { $0.id == id }) else { return false }
        let changed = confirm ? loans[i].confirmPayment() : loans[i].reportNextPayment()
        guard changed else { return false }
        let message = confirm ? "Платёж зафиксирован" : "Сообщение об оплате создано"
        lastMessage = message
        events.insert(DemoEvent(title: message, subtitle: loans[i].name + " · демонстрация", symbol: "checkmark.circle.fill"), at: 0)
        return true
    }
    func authenticate(reason: String) async -> Bool {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else { return false }
        return (try? await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason)) ?? false
    }
    func unlock() async {
        if await authenticate(reason: "Открыть Meloan") { locked = false }
    }
}
struct RootView: View {
    @EnvironmentObject private var store: DemoStore
    @Environment(\.scenePhase) private var phase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.openURL) private var openURL
    @AppStorage("meloan.demo.welcomeSeenV1") private var welcomeSeen = false
    @State private var testWelcome = ProcessInfo.processInfo.arguments.contains("-meloan-onboarding-test")
    @State private var creatingRole: LoanRole?
    @State private var showAccountInfo = false
    private var testing: Bool { ProcessInfo.processInfo.arguments.contains("-meloan-ui-test") }
    private var showWelcome: Bool { testWelcome || (!testing && !welcomeSeen) }

    private func enterDemo(_ role: LoanRole?, create: Bool = false) {
        if let role { store.role = role }
        if reduceMotion { welcomeSeen = true; testWelcome = false }
        else { withAnimation(.smooth(duration: 0.35)) { welcomeSeen = true; testWelcome = false } }
        if create { creatingRole = role }
    }

    var body: some View {
        Group {
            if store.locked {
                VStack(spacing: 24) {
                    Image(systemName: "faceid").font(.system(size: 64, weight: .light)).foregroundStyle(Color.meloanBlue)
                    Text("Meloan").font(.largeTitle.bold())
                    Text("Откройте приложение").foregroundStyle(.secondary)
                    Button("Разблокировать") { Task { await store.unlock() } }.buttonStyle(.borderedProminent)
                }.padding(32)
            } else if showWelcome {
                WelcomeView(
                    onLend: { enterDemo(.lender, create: true) },
                    onBorrow: { enterDemo(.borrower, create: true) },
                    onExplore: { enterDemo(.lender) },
                    onSignIn: { showAccountInfo = true }
                )
                .transition(.opacity)
            } else {
                TabView {
                    NavigationStack { DashboardView() }.tabItem { Label("Обзор", systemImage: "house") }
                    NavigationStack { LoanListView() }.tabItem { Label("Займы", systemImage: "arrow.left.arrow.right") }
                    NavigationStack { InboxView() }.tabItem { Label("События", systemImage: "bell") }
                    NavigationStack { SettingsView() }.tabItem { Label("Профиль", systemImage: "person.crop.circle") }
                }
            }
        }
        .sheet(item: $creatingRole) { role in NavigationStack { CreateLoanView(initialRole: role) } }
        .alert("Вход в Meloan", isPresented: $showAccountInfo) {
            Button("Открыть meloan.ru") { if let url = URL(string: "https://meloan.ru") { openURL(url) } }
            Button("Закрыть", role: .cancel) {}
        } message: {
            Text("В этой демонстрационной сборке аккаунт ещё не подключён. Войти в действующий аккаунт можно на сайте.")
        }
        .onChange(of: phase) { _, value in
            if value == .background && store.localLock { store.locked = true }
        }
    }
}
struct DemoBanner: View {
    var body: some View {
        Label("Демонстрационные данные", systemImage: "info.circle")
            .font(.footnote.weight(.medium)).foregroundStyle(.secondary)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityLabel("Демонстрационные данные")
    }
}
struct Card<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 12) { content }
            .padding(18).frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 22))
    }
}
struct HeroCard<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 12) { content }
            .padding(20).frame(maxWidth: .infinity, alignment: .leading)
            .foregroundStyle(.white)
            .background(Color.meloanNavy, in: RoundedRectangle(cornerRadius: 24))
    }
}
struct RolePicker: View {
    @Binding var role: LoanRole
    @Namespace private var selection
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var body: some View {
        HStack(spacing: 0) {
            ForEach(LoanRole.allCases) { choice in
                Button {
                    if reduceMotion { role = choice }
                    else { withAnimation(.smooth(duration: 0.30)) { role = choice } }
                } label: {
                    Text(choice.label)
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .foregroundStyle(role == choice ? Color.primary : Color.secondary)
                        .background {
                            if role == choice {
                                Capsule().fill(Color(uiColor: .secondarySystemGroupedBackground))
                                    .matchedGeometryEffect(id: "selection", in: selection)
                            }
                        }
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("role-" + choice.rawValue)
                .accessibilityAddTraits(role == choice ? [.isSelected] : [])
            }
        }
        .padding(3)
        .modifier(SignatureGlass(selected: false))
    }
}
struct LoanTile: View {
    let loan: DemoLoan
    var body: some View {
        HStack(spacing: 12) {
            Text(String(loan.name.prefix(1)))
                .font(.headline.weight(.semibold)).foregroundStyle(Color.meloanBlue)
                .frame(width: 42, height: 42)
                .background(Color.meloanBlue.opacity(0.13), in: Circle())
            VStack(alignment: .leading, spacing: 6) {
                Text(loan.name).font(.headline)
                Text(loan.terms.rateLabel).font(.subheadline).foregroundStyle(Color.meloanBlue)
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 5) {
                Text(loan.outstandingPrincipal.rubles).font(.headline).monospacedDigit()
                if loan.paymentReported {
                    Text("Платёж заявлен").font(.caption).foregroundStyle(.orange)
                } else if loan.nextPayment == nil {
                    Text("Закрыт").font(.caption).foregroundStyle(.green)
                } else { Text("Активен").font(.caption).foregroundStyle(.secondary) }
            }
        }
        .padding(.vertical, 6)
        .contentShape(Rectangle())
    }
}
func demoLoanIdentifier(_ loan: DemoLoan) -> String {
    loan.id.uuidString == "00000000-0000-0000-0000-000000000001" ? "loan-demo-lender" : "loan-" + loan.id.uuidString
}
struct MoneyLine: View {
    let title: String
    let amount: Int64
    var body: some View {
        HStack { Text(title).foregroundStyle(.secondary); Spacer(); Text(amount.rubles).monospacedDigit().fontWeight(.semibold) }
    }
}
struct DashboardView: View {
    @EnvironmentObject private var store: DemoStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var creating = false
    private var visible: [DemoLoan] { store.loans.filter { $0.role == store.role } }
    private var total: Int64 { visible.reduce(0) { $0 + $1.outstandingPrincipal } }
    private var nearest: DemoLoan? {
        visible.filter { $0.nextDate != nil }.min { ($0.nextDate ?? .distantFuture) < ($1.nextDate ?? .distantFuture) }
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                DemoBanner()
                RolePicker(role: $store.role)
                HeroCard {
                    Text("Остаток основного долга").font(.subheadline).foregroundStyle(.white.opacity(0.78))
                    Text(total.rubles)
                        .font(.system(.largeTitle, design: .default, weight: .bold)).monospacedDigit()
                        .contentTransition(reduceMotion ? .identity : .numericText())
                    HStack {
                        Text("\(visible.filter { $0.nextPayment != nil }.count) активных займа")
                        Spacer(minLength: 8)
                        Text(store.role.label)
                    }.font(.caption).foregroundStyle(.white.opacity(0.78))
                }
                if let loan = nearest, let next = loan.nextPayment, let date = loan.nextDate {
                    NavigationLink { LoanDetailView(id: loan.id) } label: {
                        Card {
                            Text("Ближайший платёж").font(.subheadline).foregroundStyle(.secondary)
                            HStack {
                                Text(date.formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "ru_RU"))))
                                    .font(.title2.bold())
                                Spacer(minLength: 8)
                                Text(next.payment.rubles).font(.title2.bold()).monospacedDigit()
                            }
                            Text(loan.name + " · " + loan.terms.rateLabel).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }.buttonStyle(.plain)
                }
                Text("Активные займы").font(.title2.bold())
                Card {
                    if visible.isEmpty { Text("Пока нет займов").foregroundStyle(.secondary) }
                    ForEach(visible) { loan in
                        NavigationLink { LoanDetailView(id: loan.id) } label: { LoanTile(loan: loan) }
                            .buttonStyle(.plain)
                            .accessibilityIdentifier(demoLoanIdentifier(loan))
                        if loan.id != visible.last?.id { Divider() }
                    }
                }
            }.padding(20)
        }
        .background { BrandCanvas() }
        .navigationTitle("Мои займы")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { creating = true } label: { Image(systemName: "plus") }
                    .accessibilityLabel("Новый заём")
            }
        }
        .sheet(isPresented: $creating) { NavigationStack { CreateLoanView(initialRole: store.role) } }
    }
}
struct LoanListView: View {
    @EnvironmentObject private var store: DemoStore
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                DemoBanner()
                ForEach(LoanRole.allCases) { role in
                    let loans = store.loans.filter { $0.role == role }
                    if !loans.isEmpty {
                        Text(role.label).font(.title2.bold())
                        Card {
                            ForEach(loans) { loan in
                                NavigationLink { LoanDetailView(id: loan.id) } label: { LoanTile(loan: loan) }
                                    .buttonStyle(.plain)
                                    .accessibilityIdentifier(demoLoanIdentifier(loan))
                                if loan.id != loans.last?.id { Divider() }
                            }
                        }
                    }
                }
            }.padding(20)
        }.background { BrandCanvas() }
        .navigationTitle("Займы")
    }
}
struct LoanDetailView: View {
    @EnvironmentObject private var store: DemoStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let id: UUID
    @State private var showConfirm = false
    @State private var showDoc = false
    @State private var amountMessage: String?
    var body: some View {
        Group {
            if let loan = store.loan(id) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        DemoBanner()
                        HeroCard {
                            Text("Остаток основного долга").font(.subheadline).foregroundStyle(.white.opacity(0.78))
                            Text(loan.outstandingPrincipal.rubles).font(.largeTitle.bold()).monospacedDigit()
                                .contentTransition(reduceMotion ? .identity : .numericText())
                            Text(loan.terms.rateLabel).font(.headline).foregroundStyle(Color.cyan)
                            ProgressView(value: Double(loan.paidPrincipal), total: Double(loan.terms.principal)).tint(.cyan)
                        }
                        if let next = loan.nextPayment {
                            Card {
                                Text("Следующий платёж").font(.subheadline).foregroundStyle(.secondary)
                                Text(next.payment.rubles).font(.title.bold()).monospacedDigit()
                                if let date = loan.nextDate { Text(date.formatted(date: .long, time: .omitted)).font(.subheadline).foregroundStyle(.secondary) }
                                Divider()
                                MoneyLine(title: "Основной долг", amount: next.principal)
                                MoneyLine(title: "Проценты", amount: next.interest)
                                GeometryReader { geo in
                                    let ratio = next.payment > 0 ? Double(next.principal) / Double(next.payment) : 0
                                    ZStack(alignment: .leading) {
                                        Capsule().fill(Color.cyan.opacity(0.50))
                                        Capsule().fill(Color.meloanBlue).frame(width: geo.size.width * ratio)
                                    }
                                }.frame(height: 8).accessibilityHidden(true)
                                if loan.role == .lender && loan.paymentReported {
                                    Button { showConfirm = true } label: {
                                        Text("Подтвердить получение").frame(maxWidth: .infinity).padding(.vertical, 6)
                                    }.modifier(PrimaryAction())
                                        .accessibilityIdentifier("payment-confirm")
                                } else if loan.role == .borrower && !loan.paymentReported {
                                    Button { showConfirm = true } label: {
                                        Text("Сообщить об оплате").frame(maxWidth: .infinity).padding(.vertical, 6)
                                    }.modifier(PrimaryAction())
                                } else if loan.paymentReported {
                                    Label("Ожидает подтверждения", systemImage: "clock").foregroundStyle(.orange).font(.subheadline)
                                } else {
                                    Text("Ожидаем сообщение заёмщика").foregroundStyle(.secondary).font(.subheadline)
                                }
                                if let amountMessage { Label(amountMessage, systemImage: "checkmark.circle.fill").foregroundStyle(.green).font(.subheadline) }
                            }
                        } else { Label("Заём закрыт", systemImage: "checkmark.seal.fill").foregroundStyle(.green).font(.headline) }
                        Card {
                            Text("Проценты по займу").font(.headline)
                            MoneyLine(title: "Уже уплачено", amount: loan.paidInterest)
                            MoneyLine(title: "Осталось по графику", amount: loan.futureInterest)
                            GeometryReader { geo in
                                let total = loan.paidInterest + loan.futureInterest
                                let ratio = total > 0 ? Double(loan.paidInterest) / Double(total) : 0
                                ZStack(alignment: .leading) {
                                    Capsule().fill(Color.meloanBlue.opacity(0.13))
                                    Capsule().fill(Color.meloanBlue).frame(width: geo.size.width * ratio)
                                }
                            }.frame(height: 8).accessibilityHidden(true)
                        }
                        Card {
                            Text("График платежей").font(.headline)
                            ForEach(loan.schedule) { row in
                                HStack(alignment: .top) {
                                    Image(systemName: row.number <= loan.paidCount ? "checkmark.circle.fill" : "circle")
                                        .foregroundStyle(row.number <= loan.paidCount ? Color.green : Color.secondary)
                                    VStack(alignment: .leading, spacing: 3) {
                                        if let date = Calendar.current.date(byAdding: .month, value: row.number, to: loan.startDate) {
                                            Text(date.formatted(date: .abbreviated, time: .omitted)).font(.subheadline.weight(.medium))
                                        }
                                        Text("Долг \(row.principal.rubles) · % \(row.interest.rubles)").font(.caption).foregroundStyle(.secondary)
                                    }
                                    Spacer()
                                    Text(row.payment.rubles).font(.subheadline.weight(.semibold)).monospacedDigit()
                                }
                                if row.number != loan.schedule.count { Divider() }
                            }
                        }
                        Button { showDoc = true } label: { Label("Условия и расписка", systemImage: "doc.text").frame(maxWidth: .infinity, alignment: .leading) }
                            .buttonStyle(.bordered)
                        ShareLink(item: "Meloan · пример займа (не договор) на \(loan.terms.principal.rubles), \(loan.terms.rateLabel).") { Label("Поделиться примером", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity, alignment: .leading) }
                            .buttonStyle(.bordered)
                    }.padding(20)
                }.background { BrandCanvas() }
                .navigationTitle(loan.name).navigationBarTitleDisplayMode(.large)
                .sheet(isPresented: $showConfirm) {
                    PaymentReview(loan: loan) {
                        let changed: Bool
                        if reduceMotion {
                            changed = store.payment(id, confirm: loan.role == .lender)
                        } else {
                            changed = withAnimation(.smooth(duration: 0.38)) { store.payment(id, confirm: loan.role == .lender) }
                        }
                        if changed { amountMessage = store.lastMessage }
                        return changed
                    }.environmentObject(store)
                }
                .sheet(isPresented: $showDoc) {
                    NavigationStack {
                        List {
                            Section("Демонстрация") {
                                Text("Это пример условий, не подписанная расписка.")
                                MoneyLine(title: "Сумма займа", amount: loan.terms.principal)
                                LabeledContent("Ставка", value: loan.terms.rateLabel)
                                LabeledContent("Срок", value: "\(loan.terms.months) мес.")
                            }
                        }.navigationTitle("Документы")
                    }
                }
            } else { ContentUnavailableView("Заём не найден", systemImage: "doc.questionmark") }
        }
    }
}
struct PaymentReview: View {
    @EnvironmentObject private var store: DemoStore
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let loan: DemoLoan
    let onConfirm: () -> Bool
    @State private var failureMessage: String?
    @State private var working = false
    @State private var completed = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Capsule().fill(Color.secondary.opacity(0.3)).frame(width: 38, height: 5).frame(maxWidth: .infinity).padding(.top, 12)
                if completed {
                    VStack(spacing: 20) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 66, weight: .light)).foregroundStyle(.green)
                            .accessibilityHidden(true)
                        Text(loan.role == .lender ? "Платёж зафиксирован" : "Сообщение об оплате создано").font(.title.bold()).multilineTextAlignment(.center)
                        Text("Демонстрационная запись добавлена в историю.").font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        if let updated = store.loan(loan.id) {
                            Text(updated.outstandingPrincipal.rubles).font(.largeTitle.bold()).monospacedDigit()
                            Text("Остаток основного долга").font(.subheadline).foregroundStyle(.secondary)
                        }
                        Button { dismiss() } label: { Text("Готово").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 7) }
                            .modifier(PrimaryAction()).accessibilityIdentifier("payment-success-done")
                    }.frame(maxWidth: .infinity).padding(.top, 30)
                    .transition(.opacity)
                } else {
                    Image(systemName: "checkmark.circle").font(.system(size: 44, weight: .light)).foregroundStyle(Color.meloanBlue)
                    Text(loan.role == .lender ? "Подтвердить получение?" : "Сообщить об оплате?").font(.title.bold())
                    if let payment = loan.nextPayment {
                        Text(payment.payment.rubles).font(.largeTitle.bold()).monospacedDigit()
                        Card {
                            MoneyLine(title: "Основной долг", amount: payment.principal)
                            Divider()
                            MoneyLine(title: "Проценты", amount: payment.interest)
                        }
                    }
                    Text("Демонстрация. Деньги не переводятся. Запись об оплате будет добавлена только в этот пример.").font(.footnote).foregroundStyle(.secondary)
                    if let failureMessage { Text(failureMessage).foregroundStyle(.red).font(.footnote) }
                    Button {
                        guard !working else { return }
                        working = true
                        Task {
                            if store.localLock {
                                guard await store.authenticate(reason: "Подтвердить запись об оплате") else {
                                    failureMessage = "Не удалось подтвердить личность. Попробуйте снова."; working = false; return
                                }
                            }
                            if onConfirm() {
                                if reduceMotion { completed = true }
                                else { withAnimation(.smooth(duration: 0.35)) { completed = true } }
                            } else {
                                failureMessage = "Запись уже обработана или недоступна."
                            }
                            working = false
                        }
                    } label: {
                        Label("Подтвердить (демо)", systemImage: store.localLock ? "faceid" : "checkmark")
                            .frame(maxWidth: .infinity).padding(.vertical, 7)
                    }.modifier(PrimaryAction()).disabled(working).accessibilityIdentifier("demo-confirm-payment")
                }
            }.padding(24)
        }
        .background { BrandCanvas() }
        .presentationDetents([.large])
        .sensoryFeedback(.success, trigger: completed) { old, new in !old && new }
    }
}
struct CreateLoanView: View {
    @EnvironmentObject private var store: DemoStore
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var amount = ""
    @State private var rate = "0"
    @State private var term = 12
    @State private var role: LoanRole
    @State private var created: UUID?
    init(initialRole: LoanRole = .lender) { _role = State(initialValue: initialRole) }
    private var terms: LoanTerms? {
        let locale = Locale(identifier: "ru_RU")
        let money = Decimal(string: amount.replacingOccurrences(of: ".", with: ","), locale: locale)
        let percent = Decimal(string: rate.replacingOccurrences(of: ".", with: ","), locale: locale)
        guard let money, let percent, money > 0, money <= 100_000_000, percent >= 0, percent <= 100 else { return nil }
        return try? LoanTerms(principal: NSDecimalNumber(decimal: money * 100).int64Value, annualRateBasisPoints: NSDecimalNumber(decimal: percent * 100).intValue, months: term)
    }
    var body: some View {
        Form {
            Section { DemoBanner() }
            Section("Стороны") {
                Picker("Моя роль", selection: $role) { ForEach(LoanRole.allCases) { Text($0.label).tag($0) } }
                TextField("Имя второй стороны", text: $name)
            }
            Section("Условия") {
                TextField("Сумма, ₽", text: $amount).keyboardType(.decimalPad)
                TextField("Годовая ставка, %", text: $rate).keyboardType(.decimalPad)
                Stepper("Срок: \(term) мес.", value: $term, in: 1...120)
            }
            if let terms, let first = terms.schedule().first {
                Section("Предварительный расчёт") {
                    MoneyLine(title: "Ежемесячный платёж", amount: first.payment)
                    MoneyLine(title: "Проценты всего", amount: terms.schedule().reduce(0) { $0 + $1.interest })
                }
            }
            Section {
                Button("Создать пример займа") {
                    guard let terms, !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
                    created = store.add(name: name.trimmingCharacters(in: .whitespacesAndNewlines), terms: terms, role: role)
                }.disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || terms == nil || created != nil)
                if created != nil {
                    Label("Пример сохранён", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
                    ShareLink(item: "Meloan: пример условий займа. Не договор и не приглашение в реальный аккаунт.") { Label("Поделиться примером", systemImage: "square.and.arrow.up") }
                    Button("Готово") { store.role = role; dismiss() }
                }
            }
        }.navigationTitle("Новый заём").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Закрыть") { dismiss() } } }
    }
}
struct InboxView: View {
    @EnvironmentObject private var store: DemoStore
    var body: some View {
        List {
            Section { DemoBanner() }
            Section("События") {
                ForEach(store.events) { event in
                    HStack(alignment: .top, spacing: 14) {
                        Image(systemName: event.symbol).foregroundStyle(Color.meloanBlue).font(.title3)
                        VStack(alignment: .leading, spacing: 5) { Text(event.title).font(.headline); Text(event.subtitle).font(.subheadline).foregroundStyle(.secondary) }
                    }.padding(.vertical, 6)
                }
            }
        }.scrollContentBackground(.hidden).background { BrandCanvas() }.navigationTitle("Уведомления")
    }
}
struct SettingsView: View {
    @EnvironmentObject private var store: DemoStore
    @State private var notificationStatus = "Проверка…"
    @State private var message = ""
    @State private var localLockUI = false
    @State private var showHelp = false
    var body: some View {
        Form {
            Section { DemoBanner(); Text("Аккаунт пока не подключён").font(.headline); Text("Passkey и восстановление доступа будут подключены к существующему аккаунту после серверной интеграции.").font(.footnote).foregroundStyle(.secondary) }
            Section("Конфиденциальность") {
                Toggle("Защита Face ID / кодом iPhone", isOn: Binding(get: { localLockUI }, set: { value in
                    if value {
                        Task {
                            if await store.authenticate(reason: "Включить защиту Meloan") { store.localLock = true; localLockUI = true }
                            else { message = "Не удалось включить защиту."; localLockUI = false }
                        }
                    } else { store.localLock = false; localLockUI = false }
                }))
            }
            Section("Уведомления") {
                LabeledContent("Разрешение", value: notificationStatus)
                Button("Разрешить уведомления") { Task { _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]); await refresh() } }
                Button("Проверить уведомления") { Task { await sendTest() } }
                Text("Тест локальный. Серверные push и напоминания APNs ещё не подключены.").font(.footnote).foregroundStyle(.secondary)
            }
            if !message.isEmpty { Text(message).font(.footnote) }
            Section("О приложении") {
                Button { showHelp = true } label: { Label("Как это работает", systemImage: "questionmark.circle") }
                    .accessibilityIdentifier("profile-help")
                Text("Meloan помогает учитывать частные займы. Не выдаёт займы и не переводит деньги.")
            }
        }.scrollContentBackground(.hidden).background { BrandCanvas() }.navigationTitle("Профиль")
         .sheet(isPresented: $showHelp) { NavigationStack { HowItWorksView() } }
         .task { localLockUI = store.localLock; await refresh() }
    }
    private func refresh() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        switch settings.authorizationStatus {
        case .authorized, .provisional, .ephemeral: notificationStatus = "Разрешено"
        case .denied: notificationStatus = "Отключено"
        default: notificationStatus = "Не запрошено"
        }
    }
    private func sendTest() async {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus) else {
            message = "Сначала разрешите уведомления в настройках iPhone."; return
        }
        let content = UNMutableNotificationContent()
        content.title = "Meloan"; content.body = "Проверка уведомлений"; content.sound = .default
        let request = UNNotificationRequest(identifier: "meloan-test", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 3, repeats: false))
        do { try await center.add(request); message = "Локальный тест запланирован через 3 секунды. Сверните приложение, чтобы увидеть его." }
        catch { message = "Не удалось запланировать тест." }
    }
}
