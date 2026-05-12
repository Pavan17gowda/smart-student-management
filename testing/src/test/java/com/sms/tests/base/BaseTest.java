package com.sms.tests.base;

import io.github.bonigarcia.wdm.WebDriverManager;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.support.ui.WebDriverWait;
import org.testng.annotations.AfterMethod;
import org.testng.annotations.BeforeMethod;

import java.time.Duration;

/**
 * Base class for all Selenium tests.
 * Handles driver setup/teardown and provides shared utilities.
 */
public class BaseTest {

    protected WebDriver driver;
    protected WebDriverWait wait;

    protected static final String BASE_URL    = System.getProperty("app.url", "http://localhost:3000");
    protected static final String ADMIN_EMAIL = "admin@school.com";
    protected static final String ADMIN_PASS  = "Admin@123";
    protected static final String TEACHER_EMAIL = "teacher@school.com";
    protected static final String TEACHER_PASS  = "Teacher@123";
    protected static final String STUDENT_EMAIL = "student@school.com";
    protected static final String STUDENT_PASS  = "Student@123";

    @BeforeMethod(alwaysRun = true)
    public void setUp() {
        WebDriverManager.chromedriver().setup();

        ChromeOptions options = new ChromeOptions();
        options.addArguments("--headless=new");   // remove for headed mode
        options.addArguments("--no-sandbox");
        options.addArguments("--disable-dev-shm-usage");
        options.addArguments("--window-size=1440,900");
        options.addArguments("--disable-gpu");

        driver = new ChromeDriver(options);
        driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(10));
        driver.manage().timeouts().pageLoadTimeout(Duration.ofSeconds(30));
        wait   = new WebDriverWait(driver, Duration.ofSeconds(15));
    }

    @AfterMethod(alwaysRun = true)
    public void tearDown() {
        if (driver != null) {
            driver.quit();
        }
    }

    /** Navigate to a path relative to BASE_URL */
    protected void navigateTo(String path) {
        driver.get(BASE_URL + path);
    }
}
