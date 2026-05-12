package com.sms.tests;

import com.sms.tests.base.BaseTest;
import com.sms.tests.pages.DashboardPage;
import com.sms.tests.pages.LoginPage;
import org.testng.Assert;
import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

/**
 * Test suite for the Admin Dashboard module.
 */
public class DashboardTest extends BaseTest {

    private DashboardPage dashPage;

    @BeforeMethod
    public void loginAsAdmin() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);
        dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();
    }

    // ── TC-D01: Dashboard loads ───────────────────────────────────────────────
    @Test(description = "Dashboard page loads successfully after login")
    public void testDashboardLoads() {
        Assert.assertTrue(dashPage.isOnDashboard(), "Should be on dashboard");
    }

    // ── TC-D02: Stat cards visible ───────────────────────────────────────────
    @Test(description = "Dashboard displays stat cards")
    public void testStatCardsVisible() {
        int count = dashPage.getStatCardCount();
        Assert.assertTrue(count >= 4, "Dashboard should show at least 4 stat cards, found: " + count);
    }

    // ── TC-D03: Navigation links ─────────────────────────────────────────────
    @Test(description = "All navigation links are present for admin")
    public void testAdminNavLinks() {
        String[] expectedLinks = {"Dashboard", "Students", "Attendance", "Marks", "Fees", "Reports", "Users"};
        for (String link : expectedLinks) {
            Assert.assertTrue(dashPage.isNavLinkPresent(link),
                "Nav link '" + link + "' should be present for admin");
        }
    }

    // ── TC-D04: Welcome message ───────────────────────────────────────────────
    @Test(description = "Dashboard shows welcome message with user name")
    public void testWelcomeMessage() {
        String welcome = dashPage.getWelcomeText();
        Assert.assertFalse(welcome.isEmpty(), "Welcome message should be displayed");
        Assert.assertTrue(welcome.contains("Welcome back"), "Welcome message should contain 'Welcome back'");
    }

    // ── TC-D05: Navigate to Students ─────────────────────────────────────────
    @Test(description = "Clicking Students nav link navigates to students page")
    public void testNavigateToStudents() {
        dashPage.clickNavLink("Students");
        Assert.assertTrue(driver.getCurrentUrl().contains("/students"),
            "Should navigate to students page");
    }

    // ── TC-D06: Navigate to Attendance ───────────────────────────────────────
    @Test(description = "Clicking Attendance nav link navigates to attendance page")
    public void testNavigateToAttendance() {
        dashPage.clickNavLink("Attendance");
        Assert.assertTrue(driver.getCurrentUrl().contains("/attendance"),
            "Should navigate to attendance page");
    }

    // ── TC-D07: Teacher nav links ─────────────────────────────────────────────
    @Test(description = "Teacher does not see admin-only nav links")
    public void testTeacherNavLinks() {
        // Logout and login as teacher
        dashPage.logout();
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(TEACHER_EMAIL, TEACHER_PASS);
        dashPage.waitForLoad();

        Assert.assertFalse(dashPage.isNavLinkPresent("Users"),
            "Teacher should not see Users nav link");
        Assert.assertFalse(dashPage.isNavLinkPresent("Fees"),
            "Teacher should not see Fees nav link");
        Assert.assertTrue(dashPage.isNavLinkPresent("Students"),
            "Teacher should see Students nav link");
    }
}
