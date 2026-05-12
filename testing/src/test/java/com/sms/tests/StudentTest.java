package com.sms.tests;

import com.sms.tests.base.BaseTest;
import com.sms.tests.pages.DashboardPage;
import com.sms.tests.pages.LoginPage;
import com.sms.tests.pages.StudentsPage;
import org.openqa.selenium.By;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.testng.Assert;
import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

/**
 * Test suite for Student Registration / Management module.
 */
public class StudentTest extends BaseTest {

    private StudentsPage studentsPage;

    @BeforeMethod
    public void loginAndNavigate() {
        LoginPage loginPage = new LoginPage(driver);
        loginPage.open(BASE_URL);
        loginPage.login(ADMIN_EMAIL, ADMIN_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();

        navigateTo("/students");
        studentsPage = new StudentsPage(driver);
        studentsPage.waitForLoad();
    }

    // ── TC-S01: Students page loads ───────────────────────────────────────────
    @Test(description = "Students page loads with table")
    public void testStudentsPageLoads() {
        Assert.assertTrue(studentsPage.isOnStudentsPage(), "Should be on students page");
    }

    // ── TC-S02: Students table has data ──────────────────────────────────────
    @Test(description = "Students table displays seeded records")
    public void testStudentsTableHasData() {
        int rows = studentsPage.getTableRowCount();
        Assert.assertTrue(rows > 0, "Students table should have at least one row");
    }

    // ── TC-S03: Search functionality ─────────────────────────────────────────
    @Test(description = "Search filters student records")
    public void testStudentSearch() {
        studentsPage.search("Alice");
        try { Thread.sleep(800); } catch (InterruptedException ignored) {}
        int rows = studentsPage.getTableRowCount();
        Assert.assertTrue(rows >= 1, "Search for 'Alice' should return at least 1 result");
    }

    // ── TC-S04: Search with no results ───────────────────────────────────────
    @Test(description = "Search with non-existent name shows empty state")
    public void testStudentSearchNoResults() {
        studentsPage.search("ZZZNOMATCH999");
        try { Thread.sleep(800); } catch (InterruptedException ignored) {}
        Assert.assertTrue(studentsPage.isTableEmpty() || studentsPage.getTableRowCount() == 0,
            "Search with no match should show empty state");
    }

    // ── TC-S05: Add Student button visible for admin ──────────────────────────
    @Test(description = "Add Student button is visible for admin role")
    public void testAddStudentButtonVisible() {
        boolean visible = driver.findElements(By.xpath("//a[contains(text(),'Add Student')]")).size() > 0;
        Assert.assertTrue(visible, "Add Student button should be visible for admin");
    }

    // ── TC-S06: Navigate to Add Student form ─────────────────────────────────
    @Test(description = "Clicking Add Student navigates to student form")
    public void testNavigateToAddStudentForm() {
        studentsPage.clickAddStudent();
        wait.until(ExpectedConditions.urlContains("/students/new"));
        Assert.assertTrue(driver.getCurrentUrl().contains("/students/new"),
            "Should navigate to new student form");
    }

    // ── TC-S07: Create new student ───────────────────────────────────────────
    @Test(description = "Admin can create a new student")
    public void testCreateStudent() {
        studentsPage.clickAddStudent();
        wait.until(ExpectedConditions.urlContains("/students/new"));

        String uniqueRoll = "TEST" + System.currentTimeMillis();
        studentsPage.fillStudentForm(
            uniqueRoll,
            "TestFirst",
            "TestLast",
            "test" + System.currentTimeMillis() + "@school.com",
            "555-9999"
        );
        studentsPage.selectClass(1);
        studentsPage.submitForm();

        // Should redirect back to students list
        wait.until(ExpectedConditions.urlContains("/students"));
        Assert.assertTrue(studentsPage.isOnStudentsPage(),
            "Should redirect to students list after creation");
    }

    // ── TC-S08: Form validation – required fields ─────────────────────────────
    @Test(description = "Student form validates required fields")
    public void testStudentFormValidation() {
        studentsPage.clickAddStudent();
        wait.until(ExpectedConditions.urlContains("/students/new"));

        // Submit empty form
        studentsPage.submitForm();

        // Should still be on the form page (validation prevents submission)
        Assert.assertTrue(driver.getCurrentUrl().contains("/students/new"),
            "Should stay on form page when required fields are empty");
    }

    // ── TC-S09: Cancel returns to list ───────────────────────────────────────
    @Test(description = "Cancel button returns to students list")
    public void testCancelStudentForm() {
        studentsPage.clickAddStudent();
        wait.until(ExpectedConditions.urlContains("/students/new"));
        studentsPage.cancelForm();

        wait.until(ExpectedConditions.urlContains("/students"));
        Assert.assertTrue(studentsPage.isOnStudentsPage(),
            "Cancel should return to students list");
    }

    // ── TC-S10: Student not visible to student role ───────────────────────────
    @Test(description = "Student role cannot see Add Student button")
    public void testStudentRoleCannotAddStudent() {
        // Logout and login as student
        navigateTo("/login");
        LoginPage loginPage = new LoginPage(driver);
        loginPage.login(STUDENT_EMAIL, STUDENT_PASS);

        DashboardPage dashPage = new DashboardPage(driver);
        dashPage.waitForLoad();

        // Students page should not be in nav for student role
        Assert.assertFalse(dashPage.isNavLinkPresent("Students"),
            "Student role should not see Students nav link");
    }
}
