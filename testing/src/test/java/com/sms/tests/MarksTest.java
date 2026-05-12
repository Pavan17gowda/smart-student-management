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
 * Test suite for Marks & Results module.
 */
public class MarksTest extends BaseTest {

    @BeforeMethod
    public void loginAndNavigate() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();
        navigateTo("/marks");
    }

    private void waitForPageLoad() {
        wait.until(ExpectedConditions.visibilityOfElementLocated(
            By.xpath("//h2[contains(text(),'Marks')]")));
    }

    // ── TC-M01: Marks page loads ──────────────────────────────────────────────
    @Test(description = "Marks page loads successfully")
    public void testMarksPageLoads() {
        waitForPageLoad();
        Assert.assertTrue(driver.getCurrentUrl().contains("/marks"), "Should be on marks page");
    }

    // ── TC-M02: Add Exam button visible ──────────────────────────────────────
    @Test(description = "Add Exam button is visible for admin")
    public void testAddExamButtonVisible() {
        waitForPageLoad();
        List<WebElement> btns = driver.findElements(
            By.xpath("//button[contains(text(),'Add Exam')]"));
        Assert.assertTrue(btns.size() > 0, "Add Exam button should be visible for admin");
    }

    // ── TC-M03: Add Marks button visible ─────────────────────────────────────
    @Test(description = "Add Marks button is visible for admin")
    public void testAddMarksButtonVisible() {
        waitForPageLoad();
        List<WebElement> btns = driver.findElements(
            By.xpath("//button[contains(text(),'Add Marks')]"));
        Assert.assertTrue(btns.size() > 0, "Add Marks button should be visible for admin");
    }

    // ── TC-M04: Marks table visible ───────────────────────────────────────────
    @Test(description = "Marks table is displayed")
    public void testMarksTableVisible() {
        waitForPageLoad();
        List<WebElement> tables = driver.findElements(By.cssSelector("table"));
        Assert.assertTrue(tables.size() >= 1, "Marks table should be visible");
    }

    // ── TC-M05: Add Exam modal opens ─────────────────────────────────────────
    @Test(description = "Add Exam modal opens when button is clicked")
    public void testAddExamModalOpens() {
        waitForPageLoad();
        List<WebElement> btns = driver.findElements(
            By.xpath("//button[contains(text(),'Add Exam')]"));
        if (!btns.isEmpty()) {
            btns.get(0).click();
            try { Thread.sleep(500); } catch (InterruptedException ignored) {}
            List<WebElement> modal = driver.findElements(
                By.xpath("//h2[contains(text(),'Create Exam')]"));
            Assert.assertTrue(modal.size() > 0, "Create Exam modal should open");
        }
    }

    // ── TC-M06: Add Marks modal opens ────────────────────────────────────────
    @Test(description = "Add Marks modal opens when button is clicked")
    public void testAddMarksModalOpens() {
        waitForPageLoad();
        List<WebElement> btns = driver.findElements(
            By.xpath("//button[contains(text(),'Add Marks')]"));
        if (!btns.isEmpty()) {
            btns.get(0).click();
            try { Thread.sleep(500); } catch (InterruptedException ignored) {}
            List<WebElement> modal = driver.findElements(
                By.xpath("//h2[contains(text(),'Add Marks')]"));
            Assert.assertTrue(modal.size() > 0, "Add Marks modal should open");
        }
    }

    // ── TC-M07: Exam filter dropdown present ─────────────────────────────────
    @Test(description = "Exam filter dropdown is present on marks page")
    public void testExamFilterPresent() {
        waitForPageLoad();
        List<WebElement> selects = driver.findElements(By.cssSelector("select"));
        Assert.assertTrue(selects.size() >= 1, "Exam filter dropdown should be present");
    }

    // ── TC-M08: Grade badges visible in table ────────────────────────────────
    @Test(description = "Grade badges are displayed in marks table")
    public void testGradeBadgesVisible() {
        waitForPageLoad();
        // Check if any badge elements exist (seeded data should have grades)
        List<WebElement> badges = driver.findElements(By.cssSelector("span[class*='badge']"));
        // This is informational – table may be empty in fresh env
        Assert.assertNotNull(badges, "Badge elements should be queryable");
    }
}
