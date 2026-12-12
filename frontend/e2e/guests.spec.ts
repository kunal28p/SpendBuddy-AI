import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("guests split by mobile number with private per-person drafts", async ({
  page,
}) => {
  const sent: string[] = [];
  await page.route("https://wa.me/**", (route) => {
    sent.push(route.request().url());
    return route.abort();
  });
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Group owner");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.test");
  await page.locator("[name=password]").fill(randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Net cash flow")).toBeVisible();
  await page.goto("/groups");
  await page.getByLabel("Group name").fill("Dinner");
  await page.getByLabel("How many people").selectOption("2");
  await page.getByLabel("Guest name for person 2").fill("Sam");
  await page.getByLabel("Mobile number for person 2").fill("+1 202 555 0111");
  await page.getByText("Create group").click();
  await expect(page.getByText("Splitting among 2 of 2 members")).toBeVisible();
  await page.getByLabel("Guest name (optional)").fill("Jo");
  await page.getByLabel("Mobile number", { exact: true }).fill("+12025550112");
  await page.getByRole("button", { name: "Add guest" }).click();
  await expect(page.getByText("Splitting among 3 of 3 members")).toBeVisible();
  await page.getByLabel("Description").fill("Private bill title");
  await page.getByLabel("Total ₹").fill("300");
  await page.getByText("Split expense").click();
  await expect(
    page.getByText("Hi Sam, Please pay ₹100 to Group owner."),
  ).toBeVisible();
  for (const [name, phone] of [
    ["Sam", "12025550111"],
    ["Jo", "12025550112"],
  ]) {
    const message = "Hi " + name + ", Please pay ₹100 to Group owner.";
    expect(await page.getByLabel("SMS " + name).getAttribute("href")).toBe(
      "sms:+" + phone + "?body=" + encodeURIComponent(message),
    );
    expect(await page.getByLabel("WhatsApp " + name).getAttribute("href")).toBe(
      "https://wa.me/" + phone + "?text=" + encodeURIComponent(message),
    );
  }
  page.once("dialog", (d) => d.accept());
  await page.getByText("Record completed guest payment").first().click();
  await expect(
    page.getByText("Hi Sam, you have no outstanding payment for this group."),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Hi Jo, Please pay ₹100 to Group owner."),
  ).toBeVisible();
  expect(sent).toHaveLength(0);
});
