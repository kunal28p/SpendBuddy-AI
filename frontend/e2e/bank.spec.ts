import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("statement preview is local and save is private and repeat-safe", async ({
  page,
}) => {
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const file = {
    name: "private-939393.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Account,939393\nDate,Narration,Debit,Credit,Balance\n" +
        day +
        ",UPI-secret@bank,45.67,,123456\n" +
        day +
        ",NEFT-secretREF,,100,123556",
    ),
  };
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("CSV Test");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.test");
  await page.locator("[name=password]").fill(randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Net cash flow")).toBeVisible();
  await page.goto("/transactions");
  const requests: string[] = [],
    writes: string[] = [];
  page.on("request", (r) => {
    requests.push(r.url() + " " + (r.postData() ?? ""));
    if (r.method() === "POST") writes.push(r.postData() ?? "");
  });
  const input = page.getByLabel("Bank statement CSV");
  await input.setInputFiles(file);
  await expect(page.getByText("2 of 2 selected")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("secret@bank");
  expect(writes).toHaveLength(0);
  await page.getByLabel("Category for row 1").selectOption("Education");
  await page.getByRole("checkbox").last().uncheck();
  await page.getByText("Save selected entries").click();
  await expect(page.getByText(/Saved 1 entry/)).toBeVisible();
  expect(JSON.parse(writes[0]).entries).toEqual([
    {
      request: expect.any(String),
      day,
      time: "00:00",
      amount: 4567,
      kind: "Expense",
      title: "Bank debit",
      category: "Education",
      method: "Other",
      notes: "",
      priority: "Unclassified",
      monthly: false,
    },
  ]);
  await input.setInputFiles(file);
  await page.getByText("Save selected entries").click();
  await expect(page.getByText(/Skipped 1 possible duplicate/)).toBeVisible();
  await input.setInputFiles(file);
  await page.getByText("Save selected entries").click();
  await expect(page.getByText(/Saved 0 entries/)).toBeVisible();
  expect(writes).toHaveLength(2);
  expect(requests.join(" ")).not.toMatch(
    /private-939393|secret@bank|secretREF|,123556|,123456/,
  );
  await page.reload();
  await expect(page.getByText("Bank debit", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Bank credit", { exact: true })).toHaveCount(1);
});
