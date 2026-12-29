import XCTest
final class MeloanUITests: XCTestCase {
    func testOverviewShowsInterestAndRoles() {
        let app = XCUIApplication()
        app.launchArguments = ["-meloan-ui-test"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Демонстрационные данные"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["18% годовых"].exists)
        app.buttons["role-borrower"].tap()
        XCTAssertTrue(app.staticTexts["Я должен"].exists)
    }
    func testPaymentDetailsAndNotifications() {
        let app = XCUIApplication()
        app.launchArguments = ["-meloan-ui-test"]
        app.launch()
        app.buttons["loan-demo-lender"].tap()
        XCTAssertTrue(app.staticTexts["Основной долг"].exists)
        XCTAssertTrue(app.staticTexts["Проценты"].exists)
        app.buttons["payment-confirm"].tap()
        XCTAssertTrue(app.buttons["demo-confirm-payment"].waitForExistence(timeout: 5))
        app.buttons["demo-confirm-payment"].tap()
        XCTAssertTrue(app.staticTexts["Платёж зафиксирован"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["payment-success-done"].exists)
        app.buttons["payment-success-done"].tap()
        XCTAssertFalse(app.buttons["demo-confirm-payment"].exists)
    }
}

extension MeloanUITests {
    func testNativeNavigationAndLoanList() {
        let app = XCUIApplication()
        app.launchArguments = ["-meloan-ui-test"]
        app.launch()
        XCTAssertTrue(app.tabBars.buttons["Обзор"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.tabBars.buttons["Займы"].exists)
        XCTAssertTrue(app.tabBars.buttons["События"].exists)
        XCTAssertTrue(app.tabBars.buttons["Профиль"].exists)
        app.tabBars.buttons["Займы"].tap()
        XCTAssertTrue(app.buttons["loan-demo-lender"].waitForExistence(timeout: 5))
    }
}

extension MeloanUITests {
    func testWelcomeExploreWithoutRegistration() {
        let app = XCUIApplication()
        app.launchArguments = ["-meloan-ui-test", "-meloan-onboarding-test"]
        app.launch()
        XCTAssertTrue(app.buttons["welcome-demo"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["Учёт частных займов"].exists)
        app.buttons["welcome-demo"].tap()
        XCTAssertTrue(app.staticTexts["Демонстрационные данные"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.tabBars.buttons["Обзор"].exists)
    }

    func testWelcomeBorrowerStartsExample() {
        let app = XCUIApplication()
        app.launchArguments = ["-meloan-ui-test", "-meloan-onboarding-test"]
        app.launch()
        XCTAssertTrue(app.buttons["welcome-borrower"].waitForExistence(timeout: 10))
        app.buttons["welcome-borrower"].tap()
        XCTAssertTrue(app.navigationBars["Новый заём"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Демонстрационные данные"].exists)
        XCTAssertTrue(app.buttons["Я должен"].exists || app.staticTexts["Я должен"].exists)
    }

    func testHelpAvailableFromProfile() {
        let app = XCUIApplication()
        app.launchArguments = ["-meloan-ui-test"]
        app.launch()
        app.tabBars.buttons["Профиль"].tap()
        app.swipeUp()
        XCTAssertTrue(app.buttons["profile-help"].waitForExistence(timeout: 5))
        app.buttons["profile-help"].tap()
        XCTAssertTrue(app.navigationBars["Как это работает"].waitForExistence(timeout: 5))
    }
}
