import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("two students share a bill, confirm payments and keep personal entries private", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pwd = randomUUID();
  async function signup(p: Page, name: string) {
    p.on("pageerror", (e) => console.error(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("/me"))
        console.log(r.status(), r.url());
    });
    const email = randomUUID() + "@example.test";
    await p.goto("/register");
    await p.getByLabel("Name", { exact: true }).fill(name);
    await p.getByLabel("Email", { exact: true }).fill(email);
    await p.locator("[name=password]").fill(pwd);
    await p.getByRole("button", { name: "Create account" }).click();
    await expect(p.getByText("Net cash flow")).toBeVisible();
    return email;
  }
  const owner = await signup(a, "Test owner"),
    guest = await signup(b, "Test member");
  expect(
    await b.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await a.getByText("Add entry").click();
  await a.getByLabel("Description").fill("Private lunch");
  await a.getByLabel("Amount in").fill("12.34");
  await a.getByText("Save transaction").click();
  await expect(a.getByText("Private lunch")).toBeVisible();
  await a.getByText("Edit", { exact: true }).click();
  await a.getByLabel("Amount in").fill("15.50");
  await a.getByText("Save transaction").click();
  await expect(a.getByText("−₹15.50")).toBeVisible();
  await b.goto("/transactions");
  await expect(b.getByText("No entries match this range.")).toBeVisible();
  await a.goto("/budgets");
  await a.getByLabel("Limit ₹").fill("20");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.getByText("75% alert")).toBeVisible();
  await a.goto("/groups");
  await a.getByLabel("Group name").fill("Campus test");
  await a.getByText("Create group").click();
  await a.getByText("Invite a registered user instead").click();
  await a.getByLabel("Registered email").fill(guest);
  await a.getByText("Invite member").click();
  await expect(a.getByLabel("Registered email")).toHaveValue("");
  await b.goto("/groups");
  await b.getByRole("button", { name: "Accept", exact: true }).click();
  await b.getByRole("link", { name: /Campus test/ }).click();
  await a.reload();
  await expect(
    a.getByText("Test member", { exact: true }).first(),
  ).toBeVisible();
  await expect(a.getByText("Splitting among 2 of 2 members")).toBeVisible();
  await a.getByLabel("Number of people splitting").selectOption("1");
  await expect(a.getByText("Splitting among 1 of 2 members")).toBeVisible();
  await a.getByLabel("Number of people splitting").selectOption("2");
  await a.getByLabel("Description").fill("Shared meal");
  await a.getByLabel("Total ₹").fill("100.01");
  await a.getByText("Split expense").click();
  await expect(a.getByText("Gets ₹50", { exact: true })).toBeVisible();
  await b.goto("/notifications");
  await expect(
    b.getByText(/Your share: ₹50.00.*Pay Test owner ₹50.00/),
  ).toBeVisible();
  await b.getByText("View current settlements").first().click();
  await expect(b.getByLabel("Paid ₹")).toBeVisible();
  for (const amount of ["20", "30"]) {
    await b.reload();
    await b.getByLabel("Paid ₹").fill(amount);
    await b.getByRole("button", { name: "Record payment" }).click();
    await expect(b.getByText(/· Pending/)).toBeVisible();
    await a.reload();
    await a.getByText("Confirm received").click();
    await expect(a.getByText(/· Confirmed$/)).toHaveCount(
      amount === "20" ? 1 : 2,
    );
  }
  await expect(a.getByText("All settled")).toBeVisible();
  await a.getByLabel("Description").fill("Lab materials");
  await a.getByLabel("Total ₹").fill("20");
  await a.getByLabel("Split method").selectOption("Exact");
  await a.getByLabel("Rupees").first().fill("4");
  await a.getByLabel("Rupees").last().fill("16");
  await a.getByText("Split expense").click();
  await expect(a.getByText("Gets ₹16", { exact: true })).toBeVisible();
  await a.goto("/companion");
  await a.locator("[name=question]").fill("Can I afford ₹500?");
  await a.getByRole("button", { name: "Ask SpendBuddy" }).click();
  await expect(a.getByText(/Offline rules|Ollama/)).toBeVisible();
  await a.getByText("Log out").click();
  await a.getByLabel("Email", { exact: true }).fill(owner);
  await a.locator("[name=password]").fill(pwd);
  await a.getByRole("button", { name: "Sign in" }).click();
  await expect(a.getByText("Private lunch")).toBeVisible();
  await expect(a.getByText(/Expenses ₹69.51/)).toBeVisible();
  await a.goto("/transactions");
  const download = a.waitForEvent("download");
  await a.getByText("Export CSV").click();
  const csv = await download;
  expect(csv.suggestedFilename()).toBe("ledger.csv");
  const fs = await import("node:fs/promises");
  const content = await fs.readFile(await csv.path(), "utf8");
  expect(content).toContain("Private lunch");
  a.once("dialog", (d) => d.accept());
  await a.getByLabel("Import CSV").setInputFiles({
    name: "import.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(content.replace("Private lunch", "Imported lunch")),
  });
  await expect(a.getByText("Imported lunch")).toBeVisible();
  await a.goto("/budgets");
  await a.locator("[name=title]").fill("Laptop fund");
  await a.getByLabel("Goal ₹").fill("2500");
  await a.getByLabel("Saved ₹").fill("100");
  await a.getByRole("button", { name: "Add goal" }).click();
  await expect(a.getByText("Laptop fund")).toBeVisible();
  await a.getByText("Update progress").click();
  await a.getByLabel("Saved ₹").last().fill("500");
  await a.getByText("Update savings").click();
  await expect(a.getByText("₹500 of ₹2,500")).toBeVisible();
  await a.goto("/analytics");
  await expect(a.getByText("Monthly income and expenses")).toBeVisible();
  await a.getByRole("button", { name: "Toggle dark mode" }).click();
  await expect(a.locator("html")).toHaveClass("dark");
  await expect(a.locator(".recharts-surface").first()).toBeVisible();
  await a.goto("/notifications");
  await expect(a.getByText(/New group expense/).first()).toBeVisible();
  await expect(a.getByText(/Receive ₹50.00 from Test member/)).toBeVisible();
  await a.goto("/groups");
  await a.getByLabel("Group name").fill("Invite on creation");
  await a.getByLabel("How many people").selectOption("2");
  await a.getByLabel("Member type").selectOption("registered");
  await a.getByLabel("Registered email for person 2").fill(guest);
  await a.getByText("Create group").click();
  await expect(a.getByText(/1 pending invitation/)).toBeVisible();
  await a.close();
  await b.close();
});
