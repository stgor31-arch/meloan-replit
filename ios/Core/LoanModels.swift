import Foundation

public enum LoanRole: String, Codable, CaseIterable, Identifiable {
    case lender, borrower
    public var id: String { rawValue }
    public var label: String { self == .lender ? "Мне должны" : "Я должен" }
}
public struct PaymentRow: Codable, Equatable, Identifiable {
    public var id: Int { number }
    public let number: Int
    public let principal: Int64
    public let interest: Int64
    public let remainingPrincipal: Int64
    public var payment: Int64 { principal + interest }
}
public enum TermsError: Error { case invalidTerms }
/// All amounts are integer kopecks. Example calculations only; real agreements use server schedule.
public struct LoanTerms: Codable, Equatable {
    public let principal: Int64
    public let annualRateBasisPoints: Int
    public let months: Int
    public init(principal: Int64, annualRateBasisPoints: Int, months: Int) throws {
        guard principal > 0, principal <= 100_000_000_00,
              (0...10_000).contains(annualRateBasisPoints), (1...120).contains(months) else {
            throw TermsError.invalidTerms
        }
        self.principal = principal
        self.annualRateBasisPoints = annualRateBasisPoints
        self.months = months
    }
    public func schedule() -> [PaymentRow] {
        let monthlyRate = Double(annualRateBasisPoints) / 120_000
        let payment: Int64
        if annualRateBasisPoints == 0 {
            payment = (principal + Int64(months) / 2) / Int64(months)
        } else {
            payment = Int64((Double(principal) * monthlyRate / (1 - pow(1 + monthlyRate, -Double(months)))).rounded())
        }
        var balance = principal
        return (1...months).map { number in
            let interest = (balance * Int64(annualRateBasisPoints) + 60_000) / 120_000
            let body = number == months ? balance : min(balance, max(0, payment - interest))
            balance -= body
            return PaymentRow(number: number, principal: body, interest: interest, remainingPrincipal: balance)
        }
    }
    public var annualRate: Double { Double(annualRateBasisPoints) / 100 }
}
public struct DemoLoan: Codable, Equatable, Identifiable {
    public let id: UUID
    public var name: String
    public let role: LoanRole
    public let terms: LoanTerms
    public let startDate: Date
    public private(set) var paidCount: Int
    public private(set) var paymentReported: Bool
    public init(id: UUID = UUID(), name: String, role: LoanRole, terms: LoanTerms, startDate: Date, paidCount: Int = 0, paymentReported: Bool = false) {
        self.id = id
        self.name = name
        self.role = role
        self.terms = terms
        self.startDate = startDate
        self.paidCount = max(0, min(paidCount, terms.months))
        self.paymentReported = paidCount < terms.months && paymentReported
    }
    public var schedule: [PaymentRow] { terms.schedule() }
    public var nextPayment: PaymentRow? { paidCount < schedule.count ? schedule[paidCount] : nil }
    public var outstandingPrincipal: Int64 { paidCount == 0 ? terms.principal : schedule[paidCount - 1].remainingPrincipal }
    public var paidInterest: Int64 { schedule.prefix(paidCount).reduce(0) { $0 + $1.interest } }
    public var futureInterest: Int64 { schedule.dropFirst(paidCount).reduce(0) { $0 + $1.interest } }
    public var paidPrincipal: Int64 { terms.principal - outstandingPrincipal }
    public var nextDate: Date? { nextPayment.flatMap { Calendar.current.date(byAdding: .month, value: $0.number, to: startDate) } }
    public mutating func reportNextPayment() -> Bool {
        guard nextPayment != nil, !paymentReported else { return false }
        paymentReported = true
        return true
    }
    public mutating func confirmPayment() -> Bool {
        guard nextPayment != nil, paymentReported else { return false }
        paidCount += 1
        paymentReported = false
        return true
    }
}
