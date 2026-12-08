import { expect, test } from "@playwright/test";

test("sign-in screen opens the registration tab", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("tab", { name: "Sign in" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "Register" }).click();
  await expect(page.getByRole("tab", { name: "Register" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByLabel("Full name")).toBeVisible();
});

test("registration page explains approval and collects account details", async ({
  page,
}) => {
  await page.goto("/signup");

  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByLabel("Work email")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Confirm password")).toBeVisible();
  await expect(
    page.getByText(
      "New accounts receive the user role and remain pending until an administrator approves them.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Register" }),
  ).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
