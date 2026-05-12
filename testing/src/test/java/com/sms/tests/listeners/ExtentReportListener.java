package com.sms.tests.listeners;

import com.aventstack.extentreports.ExtentReports;
import com.aventstack.extentreports.ExtentTest;
import com.aventstack.extentreports.Status;
import com.aventstack.extentreports.reporter.ExtentSparkReporter;
import com.aventstack.extentreports.reporter.configuration.Theme;
import org.testng.ITestContext;
import org.testng.ITestListener;
import org.testng.ITestResult;

import java.io.File;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * TestNG listener that generates an ExtentReports HTML report.
 */
public class ExtentReportListener implements ITestListener {

    private static ExtentReports extent;
    private static final ThreadLocal<ExtentTest> testThread = new ThreadLocal<>();

    private static final String REPORT_DIR  = "test-output";
    private static final String REPORT_FILE = REPORT_DIR + "/ExtentReport.html";

    @Override
    public void onStart(ITestContext context) {
        new File(REPORT_DIR).mkdirs();

        ExtentSparkReporter spark = new ExtentSparkReporter(REPORT_FILE);
        spark.config().setTheme(Theme.STANDARD);
        spark.config().setDocumentTitle("Smart SMS – Test Report");
        spark.config().setReportName("Automation Test Results");
        spark.config().setTimeStampFormat("yyyy-MM-dd HH:mm:ss");

        extent = new ExtentReports();
        extent.attachReporter(spark);
        extent.setSystemInfo("Application", "Smart Student Management System");
        extent.setSystemInfo("Environment", "QA");
        extent.setSystemInfo("Browser",     "Chrome (Headless)");
        extent.setSystemInfo("Executed By", System.getProperty("user.name"));
        extent.setSystemInfo("Timestamp",
            LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
    }

    @Override
    public void onTestStart(ITestResult result) {
        ExtentTest test = extent.createTest(
            result.getTestClass().getName() + " :: " + result.getMethod().getMethodName(),
            result.getMethod().getDescription()
        );
        testThread.set(test);
        test.log(Status.INFO, "Test started: " + result.getMethod().getMethodName());
    }

    @Override
    public void onTestSuccess(ITestResult result) {
        testThread.get().log(Status.PASS, "Test PASSED");
    }

    @Override
    public void onTestFailure(ITestResult result) {
        ExtentTest test = testThread.get();
        test.log(Status.FAIL, "Test FAILED");
        test.log(Status.FAIL, result.getThrowable());
    }

    @Override
    public void onTestSkipped(ITestResult result) {
        testThread.get().log(Status.SKIP, "Test SKIPPED: " + result.getThrowable());
    }

    @Override
    public void onFinish(ITestContext context) {
        if (extent != null) {
            extent.flush();
            System.out.println("\n✅ Extent Report generated: " + new File(REPORT_FILE).getAbsolutePath());
        }
    }
}
