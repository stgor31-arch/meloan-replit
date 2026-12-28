import XCTest
@testable import MeloanCore

final class LoanModelTests: XCTestCase {
    func testInterestFreeSchedule() throws {
        let terms = try LoanTerms(principal: 120_000_00, annualRateBasisPoints: 0, months: 12)
        let rows = terms.schedule()
        XCTAssertEqual(rows.count, 12)
        XCTAssertEqual(rows[0].payment, 10_000_00)
        XCTAssertEqual(rows.reduce(0) { $0 + $1.interest }, 0)
        XCTAssertEqual(rows.last?.remainingPrincipal, 0)
    }
    func testInterestAndPrincipalAreSeparate() throws {
        let terms = try LoanTerms(principal: 120_000_00, annualRateBasisPoints: 1800, months: 12)
        let rows = terms.schedule()
        XCTAssertEqual(rows[0].interest, 1_800_00)
        XCTAssertEqual(rows[0].payment, rows[0].principal + rows[0].interest)
        XCTAssertEqual(rows.reduce(0) { $0 + $1.principal }, 120_000_00)
        XCTAssertEqual(rows.last?.remainingPrincipal, 0)
    }
    func testInvalidTerms() {
        XCTAssertThrowsError(try LoanTerms(principal: 0, annualRateBasisPoints: 1200, months: 12))
        XCTAssertThrowsError(try LoanTerms(principal: 10_000_00, annualRateBasisPoints: -1, months: 12))
        XCTAssertThrowsError(try LoanTerms(principal: 10_000_00, annualRateBasisPoints: 0, months: 0))
    }
    func testPaymentCannotBeConfirmedTwice() throws {
        var ledger = DemoLoan(name: "Мария", role: .lender, terms: try LoanTerms(principal: 20_000_00, annualRateBasisPoints: 0, months: 2), startDate: Date())
        XCTAssertTrue(ledger.reportNextPayment())
        XCTAssertTrue(ledger.confirmPayment())
        XCTAssertFalse(ledger.confirmPayment())
        XCTAssertEqual(ledger.paidCount, 1)
        XCTAssertEqual(ledger.outstandingPrincipal, 10_000_00)
    }
}
