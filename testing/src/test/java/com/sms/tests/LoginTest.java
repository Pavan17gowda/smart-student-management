package com.sms.tests;

import com.sms.tests.base.BaseTest;
import com.sms.tests.pages.DashboardPage;
import com.sms.tests.pages.LoginPage;
import org.openqa.selenium.By;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.testng.Assert;
import org.testng.annotations.Test;

/**
 * Test suite for Login / Authentication module.
 */
public class LoginTest extends BaseTest {

    // ── TC-L01: Page loads correctly ─────────────────────────────────────────
    @Test(description = "Login page loads with all required elements")
    public void testLoginPageLoads() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);

        Assert.assertTrue(loginPage.isOnLoginPage(), "Should be on login page");
        Assert.assertTrue(loginPage.isDemoSectionVisible(), "Demo credentials section should be visible");
        Assert.assertTrue(driver.getTitle().contains("SMS") || driver.getTitle().contains("Smart"),
            "Page title should contain app name");
    }

    // ── TC-L02: Successful admin login ───────────────────────────────────────
    @Test(description = "Admin can log in with valid credentials")
    public void testAdminLoginSuccess() {
        LoginPage    loginPage    = new LoginPage(driver);
        DashboardPage dashPage   = new DashboardPage(driver);

        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);

        dashPage.waitForLoad();
        Assert.assertTrue(dashPage.isOnDashboard(), "Admin should be redirected to dashboard");
    }

    // ── TC-L03: Teacher login ────────────────────────────────────────────────
    @Test(description = "Teacher can log in with valid credentials")
    public void testTeacherLoginSuccess() {
        LoginPage     loginPage = new LoginPage(driver);
        DashboardPage dashPage  = new DashboardPage(driver);

        loginPage.open(BASE_URL);
        loginPage.login(TEACHER_EMAIL, TEACHER_PASS);

        dashPage.waitForLoad();
        Assert.assertTrue(dashPage.isOnDashboard(), "Teacher should be redirected to dashboard");
    }

    // ── TC-L04: Student login ────────────────────────────────────────────────
    @Test(description = "Student can log in with valid credentials")
    public void testStudentLoginSuccess() {
        LoginPage     loginPage = new LoginPage(driver);
        DashboardPage dashPage  = new DashboardPage(driver);

        loginPage.open(BASE_URL);
        loginPage.login(STUDENT_EMAIL, STUDENT_PASS);

        dashPage.waitForLoad();
        Assert.assertTrue(dashPage.isOnDashboard(), "Student should be redirected to dashboard");
    }

    // ── TC-L05: Invalid credentials ──────────────────────────────────────────
    @Test(description = "Login fails with wrong password")
    public void testLoginWithWrongPassword() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, "wrongpassword");

        // Should stay on login page
        wait.until(ExpectedConditions.urlContains("/login"));
        Assert.assertTrue(loginPage.isOnLoginPage(), "Should remain on login page after failed login");
    }

    // ── TC-L06: Empty email validation ───────────────────────────────────────
    @Test(description = "Login form shows validation error for empty email")
    public void testLoginEmptyEmail() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.enterPassword(ADMIN_PASS);
        loginPage.clickSubmit();

        Assert.assertTrue(loginPage.isOnLoginPage(), "Should stay on login page with empty email");
    }

    // ── TC-L07: Invalid email format ─────────────────────────────────────────
    @Test(description = "Login form validates email format")
    public void testLoginInvalidEmailFormat() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.enterEmail("not-an-email");
        loginPage.enterPassword(ADMIN_PASS);
        loginPage.clickSubmit();

        Assert.assertTrue(loginPage.isOnLoginPage(), "Should stay on login page with invalid email");
    }

    // ── TC-L08: Logout ───────────────────────────────────────────────────────
    @Test(description = "User can log out successfully")
    public void testLogout() {
        LoginPage     loginPage = new LoginPage(driver);
        DashboardPage dashPage  = new DashboardPage(driver);

        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);
        dashPage.waitForLoad();

        dashPage.logout();

        wait.until(ExpectedConditions.urlContains("/login"));
        Assert.assertTrue(loginPage.isOnLoginPage(), "Should be redirected to login after logout");
    }

    // ── TC-L09: Protected route redirect ─────────────────────────────────────
    @Test(description = "Unauthenticated access to dashboard redirects to login")
    public void testProtectedRouteRedirect() {
        navigateTo("/dashboard");
        wait.until(ExpectedConditions.urlContains("/login"));
        Assert.assertTrue(driver.getCurrentUrl().contains("/login"),
            "Unauthenticated user should be redirected to login");
    }
}
