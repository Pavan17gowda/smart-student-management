package com.sms.tests;

import com.sms.tests.base.BaseTest;
import com.sms.tests.pages.DashboardPage;
import com.sms.tests.pages.LoginPage;
import org.openqa.selenium.By;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.testng.Assert;
import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

import java.util.List;

/**
 * Test suite for Fee Management module.
 */
public class FeeTest extends BaseTest {

    @BeforeMethod
    public void loginAndNavigate() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();
        navigateTo("/fees");
    }

    private void waitForPageLoad() {
        wait.until(ExpectedConditions.visibilityOfElementLocated(
            By.xpath("//h2[contains(text(),'Fee')]")));
    }

    // ── TC-F01: Fees page loads ───────────────────────────────────────────────
    @Test(description = "Fee Management page loads successfully")
    public void testFeesPageLoads() {
        waitForPageLoad();
        Assert.assertTrue(driver.getCurrentUrl().contains("/fees"), "Should be on fees page");
    }

    // ── TC-F02: Summary cards visible ────────────────────────────────────────
    @Test(description = "Fee summary cards are displayed")
    public void testFeeSummaryCardsVisible() {
        waitForPageLoad();
        try { Thread.sleep(1000); } catch (InterruptedException ignored) {}
        List<WebElement> cards = driver.findElements(By.cssSelector(".card"));
        Assert.assertTrue(cards.size() >= 4, "At least 4 summary cards should be visible");
    }

    // ── TC-F03: Add Fee Record button visible ─────────────────────────────────
    @Test(description = "Add Fee Record button is visible for admin")
    public void testAddFeeButtonVisible() {
        waitForPageLoad();
        List<WebElement> btns = driver.findElements(
            By.xpath("//button[contains(text(),'Add Fee Record')]"));
        Assert.assertTrue(btns.size() > 0, "Add Fee Record button should be visible");
    }

    // ── TC-F04: Fees table visible ────────────────────────────────────────────
    @Test(description = "Fees table is displayed")
    public void testFeesTableVisible() {
        waitForPageLoad();
        List<WebElement> tables = driver.findElements(By.cssSelector("table"));
        Assert.assertTrue(tables.size() >= 1, "Fees table should be visible");
    }

    // ── TC-F05: Add Fee modal opens ───────────────────────────────────────────
    @Test(description = "Add Fee Record modal opens when button is clicked")
    public void testAddFeeModalOpens() {
        waitForPageLoad();
        List<WebElement> btns = driver.findElements(
            By.xpath("//button[contains(text(),'Add Fee Record')]"));
        if (!btns.isEmpty()) {
            btns.get(0).click();
            try { Thread.sleep(500); } catch (InterruptedException ignored) {}
            List<WebElement> modal = driver.findElements(
                By.xpath("//h2[contains(text(),'Add Fee Record')]"));
            Assert.assertTrue(modal.size() > 0, "Add Fee Record modal should open");
        }
    }

    // ── TC-F06: Status filter present ────────────────────────────────────────
    @Test(description = "Status filter dropdown is present on fees page")
    public void testStatusFilterPresent() {
        waitForPageLoad();
        List<WebElement> selects = driver.findElements(By.cssSelector("select"));
        Assert.assertTrue(selects.size() >= 1, "Status filter dropdown should be present");
    }

    // ── TC-F07: Teacher cannot access fees page ───────────────────────────────
    @Test(description = "Teacher role is redirected away from fees page")
    public void testTeacherCannotAccessFees() {
        navigateTo("/login");
        LoginPage loginPage = new LoginPage(driver);
        loginPage.login(TEACHER_EMAIL, TEACHER_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();
        navigateTo("/fees");

        try { Thread.sleep(1000); } catch (InterruptedException ignored) {}
        // Should be redirected to dashboard
        Assert.assertFalse(driver.getCurrentUrl().contains("/fees"),
            "Teacher should not be able to access fees page");
    }

    // ── TC-F08: Seeded fee records visible ───────────────────────────────────
    @Test(description = "Seeded fee records are displayed in the table")
    public void testSeededFeeRecordsVisible() {
        waitForPageLoad();
        try { Thread.sleep(1000); } catch (InterruptedException ignored) {}
        List<WebElement> rows = driver.findElements(By.cssSelector("tbody tr"));
        long dataRows = rows.stream()
            .filter(r -> !r.getText().contains("No records"))
            .count();
        Assert.assertTrue(dataRows > 0, "Seeded fee records should be visible");
    }
}
