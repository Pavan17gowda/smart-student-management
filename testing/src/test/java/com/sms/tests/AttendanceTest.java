package com.sms.tests;

import com.sms.tests.base.BaseTest;
import com.sms.tests.pages.DashboardPage;
import com.sms.tests.pages.LoginPage;
import org.openqa.selenium.By;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.testng.Assert;
import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

import java.util.List;

/**
 * Test suite for Attendance Management module.
 */
public class AttendanceTest extends BaseTest {

    @BeforeMethod
    public void loginAndNavigate() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();
        navigateTo("/attendance");
    }

    private void waitForPageLoad() {
        wait.until(ExpectedConditions.visibilityOfElementLocated(
            By.xpath("//h2[contains(text(),'Attendance')]")));
    }

    // ── TC-A01: Attendance page loads ────────────────────────────────────────
    @Test(description = "Attendance page loads successfully")
    public void testAttendancePageLoads() {
        waitForPageLoad();
        Assert.assertTrue(driver.getCurrentUrl().contains("/attendance"),
            "Should be on attendance page");
    }

    // ── TC-A02: Class filter present ─────────────────────────────────────────
    @Test(description = "Class filter dropdown is present")
    public void testClassFilterPresent() {
        waitForPageLoad();
        List<WebElement> selects = driver.findElements(By.cssSelector("select"));
        Assert.assertTrue(selects.size() >= 1, "At least one filter dropdown should be present");
    }

    // ── TC-A03: Date filter present ──────────────────────────────────────────
    @Test(description = "Date filter input is present")
    public void testDateFilterPresent() {
        waitForPageLoad();
        List<WebElement> dateInputs = driver.findElements(By.cssSelector("input[type='date']"));
        Assert.assertTrue(dateInputs.size() >= 1, "Date filter should be present");
    }

    // ── TC-A04: Mark Attendance button appears after class selection ──────────
    @Test(description = "Mark Attendance button appears when a class is selected")
    public void testMarkAttendanceButtonAppearsAfterClassSelection() {
        waitForPageLoad();

        List<WebElement> selects = driver.findElements(By.cssSelector("select"));
        if (!selects.isEmpty()) {
            Select classSelect = new Select(selects.get(0));
            if (classSelect.getOptions().size() > 1) {
                classSelect.selectByIndex(1);
                try { Thread.sleep(500); } catch (InterruptedException ignored) {}

                List<WebElement> markBtn = driver.findElements(
                    By.xpath("//button[contains(text(),'Mark Attendance')]"));
                Assert.assertTrue(markBtn.size() > 0,
                    "Mark Attendance button should appear after class selection");
            }
        }
    }

    // ── TC-A05: Attendance records table visible ──────────────────────────────
    @Test(description = "Attendance records table is displayed")
    public void testAttendanceTableVisible() {
        waitForPageLoad();
        List<WebElement> tables = driver.findElements(By.cssSelector("table"));
        Assert.assertTrue(tables.size() >= 1, "Attendance table should be visible");
    }

    // ── TC-A06: Teacher can access attendance ─────────────────────────────────
    @Test(description = "Teacher role can access attendance page")
    public void testTeacherCanAccessAttendance() {
        navigateTo("/login");
        LoginPage loginPage = new LoginPage(driver);
        loginPage.login(TEACHER_EMAIL, TEACHER_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();
        navigateTo("/attendance");
        waitForPageLoad();

        Assert.assertTrue(driver.getCurrentUrl().contains("/attendance"),
            "Teacher should be able to access attendance page");
    }
}
