import { expect, test } from "@playwright/test";

test("landing page opens and shows core CTA", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Social WishList" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Начать" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Открыть кабинет" })).toBeVisible();
});

test("landing page shows feature cards and templates", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Списки желаний")).toBeVisible();
  await expect(page.getByText("Без дублей")).toBeVisible();
  await expect(page.getByText("Скинуться вместе")).toBeVisible();
  await expect(page.getByText("День рождения")).toBeVisible();
});

test("auth page renders login/register controls", async ({ page }) => {
  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "Войти" })).toBeVisible();
  await expect(page.getByPlaceholder("Email")).toBeVisible();
  await expect(page.getByPlaceholder(/Пароль/)).toBeVisible();
  await expect(page.getByText("На главную")).toBeVisible();
});

test("auth page can switch between login and register modes", async ({ page }) => {
  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "Войти" })).toBeVisible();
  await page.getByTestId("auth-toggle-mode-button").click();
  await expect(page.getByRole("heading", { name: "Создать аккаунт" })).toBeVisible();
  await expect(page.getByPlaceholder("Ваше имя")).toBeVisible();
  await page.getByTestId("auth-toggle-mode-button").click();
  await expect(page.getByRole("heading", { name: "Войти" })).toBeVisible();
});

test("business smoke: register, create wishlist, open public page by slug", async ({ page }) => {
  const email = `qa+${Date.now()}@example.com`;
  const password = "verysecure123";
  const displayName = "QA User";
  const wishlistTitle = `Birthday ${Date.now()}`;

  await page.goto("/auth");
  await page.getByTestId("auth-toggle-mode-button").click();
  await page.getByTestId("auth-display-name-input").fill(displayName);
  await page.getByTestId("auth-email-input").fill(email);
  await page.getByTestId("auth-password-input").fill(password);
  await page.getByTestId("auth-submit-button").click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  await expect(page.getByText(`Привет, ${displayName}!`)).toBeVisible();

  await page.getByTestId("wishlist-title-input").fill(wishlistTitle);
  await page.getByTestId("wishlist-description-input").fill("Smoke wishlist description");
  await page.getByTestId("create-wishlist-submit").click();

  await expect(page.getByText(wishlistTitle)).toBeVisible();

  const publicLink = page.locator("[data-testid^='wishlist-public-link-']").first();
  await expect(publicLink).toBeVisible({ timeout: 5000 });

  const href = await publicLink.getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);

  await expect(page).toHaveURL(/\/s\//);
  await expect(page.getByRole("heading", { name: wishlistTitle })).toBeVisible();
  await expect(page.getByText("Публичный вишлист")).toBeVisible();
});
