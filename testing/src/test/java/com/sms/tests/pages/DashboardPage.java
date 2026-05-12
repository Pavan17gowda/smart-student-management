package com.sms.tests.pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.List;

/**
 * Page Object for the Dashboard page.
 */
public class DashboardPage {

    private final WebDriver driver;
    private final WebDriverWait wait;

    private final By statCards    = By.cssSelector(".card");
    private final By navLinks     = By.cssSelector("nav a");
    private final By logoutButton = By.xpath("//button[contains(text(),'Logout')]");
    private final By pageHeading  = By.xpath("//h2[contains(text(),'Dashboard')]");
    private final By spinner      = By.cssSelector(".animate-spin");

    public DashboardPage(WebDriver driver) {
        this.driver = driver;
        this.wait   = new WebDriverWait(driver, Duration.ofSeconds(15));
    }

    public void waitForLoad() {
        // Wait for spinner to disappear
        try {
            wait.until(ExpectedConditions.invisibilityOfElementLocated(spinner));
        } catch (Exception ignored) {}
        wait.until(ExpectedConditions.visibilityOfElementLocated(pageHeading));
    }

    public boolean isOnDashboard() {
        return driver.getCurrentUrl().contains("/dashboard");
    }

    public int getStatCardCount() {
        List<WebElement> cards = driver.findElements(statCards);
        return cards.size();
    }

    public boolean isNavLinkPresent(String linkText) {
        List<WebElement> links = driver.findElements(navLinks);
        return links.stream().anyMatch(l -> l.getText().trim().equalsIgnoreCase(linkText));
    }

    public void clickNavLink(String linkText) {
        List<WebElement> links = driver.findElements(navLinks);
        links.stream()
             .filter(l -> l.getText().trim().equalsIgnoreCase(linkText))
             .findFirst()
             .ifPresent(WebElement::click);
    }

    public void logout() {
        wait.until(ExpectedConditions.elementToBeClickable(logoutButton)).click();
    }

    public String getWelcomeText() {
        try {
            return driver.findElement(By.xpath("//p[contains(text(),'Welcome back')]")).getText();
        } catch (Exception e) {
            return "";
        }
    }
}
