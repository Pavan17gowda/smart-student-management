package com.sms.tests.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.List;

/**
 * Page Object for the Students list and form pages.
 */
public class StudentsPage {

    private final WebDriver driver;
    private final WebDriverWait wait;

    private final By addStudentBtn  = By.xpath("//a[contains(text(),'Add Student')]");
    private final By searchInput    = By.cssSelector("input[placeholder*='Search']");
    private final By tableRows      = By.cssSelector("tbody tr");
    private final By pageHeading    = By.xpath("//h2[contains(text(),'Students')]");

    // Form fields
    private final By rollNumberInput  = By.cssSelector("input[name='roll_number']");
    private final By firstNameInput   = By.cssSelector("input[name='first_name']");
    private final By lastNameInput    = By.cssSelector("input[name='last_name']");
    private final By emailInput       = By.cssSelector("input[name='email']");
    private final By phoneInput       = By.cssSelector("input[name='phone']");
    private final By classSelect      = By.cssSelector("select[name='class_id']");
    private final By submitBtn        = By.cssSelector("button[type='submit']");
    private final By cancelBtn        = By.xpath("//button[contains(text(),'Cancel')]");

    public StudentsPage(WebDriver driver) {
        this.driver = driver;
        this.wait   = new WebDriverWait(driver, Duration.ofSeconds(15));
    }

    public void waitForLoad() {
        wait.until(ExpectedConditions.visibilityOfElementLocated(pageHeading));
    }

    public void clickAddStudent() {
        wait.until(ExpectedConditions.elementToBeClickable(addStudentBtn)).click();
    }

    public void search(String query) {
        WebElement input = wait.until(ExpectedConditions.elementToBeClickable(searchInput));
        input.clear();
        input.sendKeys(query);
    }

    public int getTableRowCount() {
        try {
            List<WebElement> rows = driver.findElements(tableRows);
            // Exclude "no records" row
            return (int) rows.stream()
                .filter(r -> !r.getText().contains("No records"))
                .count();
        } catch (Exception e) {
            return 0;
        }
    }

    public boolean isTableEmpty() {
        try {
            return driver.findElement(By.xpath("//td[contains(text(),'No records')]")).isDisplayed();
        } catch (Exception e) {
            return false;
        }
    }

    // Form methods
    public void fillStudentForm(String roll, String firstName, String lastName, String email, String phone) {
        wait.until(ExpectedConditions.visibilityOfElementLocated(rollNumberInput));
        clearAndType(rollNumberInput, roll);
        clearAndType(firstNameInput,  firstName);
        clearAndType(lastNameInput,   lastName);
        clearAndType(emailInput,      email);
        clearAndType(phoneInput,      phone);
    }

    public void selectClass(int index) {
        try {
            WebElement sel = driver.findElement(classSelect);
            new org.openqa.selenium.support.ui.Select(sel).selectByIndex(index);
        } catch (Exception ignored) {}
    }

    public void submitForm() {
        wait.until(ExpectedConditions.elementToBeClickable(submitBtn)).click();
    }

    public void cancelForm() {
        wait.until(ExpectedConditions.elementToBeClickable(cancelBtn)).click();
    }

    public boolean isOnStudentsPage() {
        return driver.getCurrentUrl().contains("/students") && !driver.getCurrentUrl().contains("/new")
               && !driver.getCurrentUrl().contains("/edit");
    }

    private void clearAndType(By locator, String text) {
        WebElement el = driver.findElement(locator);
        el.clear();
        el.sendKeys(text);
    }
}
