import { test, expect } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';

test('E2E-01 покупка: каталог → корзина → оформление → мои заказы', async ({ page }) => {
  await page.goto(BASE);
  await expect(page.getByRole('heading', { name: 'Каталог' })).toBeVisible();
  await page.getByRole('link', { name: 'Войти' }).click();
  await page.getByLabel('E-mail').fill('client@demo.local');
  await page.locator('input[type="password"]').fill('Password123!');
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByRole('heading', { name: 'Каталог' })).toBeVisible({ timeout: 10000 });
  const add = page.getByRole('button', { name: /В корзину|В корзине/ }).first();
  await add.click();
  await page.getByRole('link', { name: /Корзина/ }).click();
  await page.getByRole('link', { name: 'Оформить заказ' }).click();
  await page.getByLabel('Имя').fill('Тест');
  await page.getByLabel('Телефон').fill('+375291112233');
  await page.getByLabel('Адрес').fill('Минск');
  await page.getByRole('button', { name: 'Далее' }).click();
  await page.getByLabel(/Номер карты/).fill('4111111111111111');
  await page.getByRole('button', { name: 'К подтверждению' }).click();
  await page.getByRole('button', { name: 'Подтвердить заказ' }).click();
  await expect(page.getByText(/Заказ оформлен|Мои заказы/)).toBeVisible({ timeout: 15000 });
});

test('E2E-05 client не попадает в кабинет', async ({ page }) => {
  await page.goto(`${BASE}/auth`);
  await page.getByLabel('E-mail').fill('client@demo.local');
  await page.locator('input[type="password"]').fill('Password123!');
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.goto(`${BASE}/admin-panel`);
  await expect(page).not.toHaveURL(/\/admin-panel$/);
});

test('E2E-07 ширина 390 без горизонтальной прокрутки, тема', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE);
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(scroll).toBeFalsy();
});
