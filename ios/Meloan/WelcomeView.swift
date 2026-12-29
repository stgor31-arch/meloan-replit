import SwiftUI

struct WelcomeView: View {
    let onLend: () -> Void
    let onBorrow: () -> Void
    let onExplore: () -> Void
    let onSignIn: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                HStack(spacing: 13) {
                    Image("MeloanShield")
                        .resizable().scaledToFit()
                        .frame(width: 66, height: 66)
                        .clipShape(RoundedRectangle(cornerRadius: 19))
                        .overlay { RoundedRectangle(cornerRadius: 19).strokeBorder(.primary.opacity(0.06)) }
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Meloan").font(.system(.largeTitle, design: .default, weight: .bold))
                            .foregroundStyle(Color.meloanBlue)
                        Text("simple agreements").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                .padding(.top, 12)

                VStack(alignment: .leading, spacing: 10) {
                    Text("Учёт частных займов").font(.system(.largeTitle, design: .default, weight: .bold))
                        .accessibilityAddTraits(.isHeader)
                    Text("Договорённости, которым доверяют.")
                        .font(.title3.weight(.semibold))
                    Text("Дали деньги в долг или взяли взаймы? Следите за условиями, остатком и платежами вместе.")
                        .font(.body).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                VStack(alignment: .leading, spacing: 17) {
                    WelcomeBenefit(symbol: "doc.text", title: "Условия", detail: "Сумма, срок и ставка в одном месте.")
                    WelcomeBenefit(symbol: "chart.bar.xaxis", title: "График и проценты", detail: "Видно, сколько уже выплачено и сколько осталось.")
                    WelcomeBenefit(symbol: "checkmark.seal", title: "Подтверждение платежей", detail: "Обе стороны видят общую историю.")
                }
                .padding(18)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 24))
                VStack(spacing: 10) {
                    roleButton("Я даю деньги", symbol: "arrow.up.right", action: onLend)
                        .accessibilityIdentifier("welcome-lender")
                    roleButton("Я беру деньги", symbol: "arrow.down.left", action: onBorrow)
                        .accessibilityIdentifier("welcome-borrower")
                    Button(action: onExplore) {
                        HStack(spacing: 8) {
                            Image(systemName: "play.circle")
                            Text("Посмотреть, как это работает")
                        }
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 46)
                    }
                    .modifier(PrimaryAction())
                    .accessibilityIdentifier("welcome-demo")
                    Text("Пример без регистрации")
                        .font(.caption).foregroundStyle(.secondary)
                }
                VStack(spacing: 8) {
                    Button(action: onSignIn) {
                        Text("Уже пользуетесь Meloan? ") + Text("Войти").fontWeight(.semibold)
                    }
                    .font(.subheadline)
                    .accessibilityIdentifier("welcome-signin")
                    Text("Meloan не выдаёт займы, не подбирает кредиторов и не переводит деньги.")
                        .font(.caption).foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity)
                .padding(.bottom, 20)
            }
            .padding(.horizontal, 24)
            .frame(maxWidth: 480)
            .frame(maxWidth: .infinity)
        }
        .background { BrandCanvas() }
    }

    private func roleButton(_ title: String, symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: symbol)
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(Color.meloanBlue)
                    .frame(width: 34, height: 34)
                    .background(Color.meloanBlue.opacity(0.11), in: Circle())
                Text(title).font(.headline).foregroundStyle(.primary)
                Spacer(minLength: 8)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .modifier(SignatureGlass(selected: false))
    }
}

struct WelcomeBenefit: View {
    let symbol: String
    let title: String
    let detail: String
    var body: some View {
        HStack(alignment: .top, spacing: 13) {
            Image(systemName: symbol)
                .font(.title3.weight(.medium))
                .foregroundStyle(Color.meloanBlue)
                .frame(width: 34, height: 34)
                .background(Color.meloanBlue.opacity(0.09), in: RoundedRectangle(cornerRadius: 11))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.subheadline.weight(.semibold))
                Text(detail).font(.footnote).foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct HowItWorksView: View {
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Частный заём в четыре шага").font(.largeTitle.bold())
                Card {
                    WelcomeBenefit(symbol: "1.circle", title: "Согласуйте условия", detail: "Сумма, годовая ставка, срок и даты платежей.")
                    Divider()
                    WelcomeBenefit(symbol: "2.circle", title: "Создайте заём", detail: "Зафиксируйте условия и пригласите вторую сторону в общий график.")
                    Divider()
                    WelcomeBenefit(symbol: "3.circle", title: "Следите за графиком", detail: "Основной долг, проценты и ближайшая дата всегда перед глазами.")
                    Divider()
                    WelcomeBenefit(symbol: "4.circle", title: "Подтвердите оплату", detail: "Заёмщик отмечает платёж, займодавец подтверждает его получение.")
                }
                Text("Деньги передаются напрямую между людьми. Meloan ведёт учёт и не выполняет денежные переводы.")
                    .font(.footnote).foregroundStyle(.secondary)
                DemoBanner()
            }
            .padding(24)
        }
        .background { BrandCanvas() }
        .navigationTitle("Как это работает")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Готово") { dismiss() } } }
    }
}
