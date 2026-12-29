import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const demo = { email: process.env.DEMO_EMAIL!, password: process.env.DEMO_PASSWORD! };

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("add a note, find it after a reload, delete it, sign out", async ({ page }) => {
  await page.goto("/");
  await signIn(page, demo.email, demo.password);
  await expect(page.getByText("No notes yet")).toBeVisible();

  await page.getByLabel("Beer").fill("Morning After");
  await page.getByLabel("Rating").selectOption("4");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("article")).toContainText("Morning After 4/5");

  await page.reload();
  await expect(page.getByRole("article")).toContainText("Morning After 4/5");

  await page.getByRole("button", { name: "Delete Morning After" }).click();
  await expect(page.getByText("No notes yet")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});

test("a wrong password is refused", async ({ page }) => {
  await page.goto("/");
  await signIn(page, demo.email, "Not-The-Password-1");
  await expect(page.getByText("Incorrect username or password")).toBeVisible();
});

test("someone new can sign up, be confirmed and sign in", async ({ page }) => {
  const email = "newcomer@example.com";
  const password = "Another-Coder-1";
  await page.goto("/");
  await page.getByRole("tab", { name: "Create Account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm Password").fill(password);
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByLabel("Confirmation Code")).toBeVisible();

  execFileSync("node", ["scripts/confirm.mjs", email], { cwd: "..", stdio: "inherit" });

  await page.reload();
  await signIn(page, email, password);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
