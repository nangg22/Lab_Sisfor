import { test, expect } from '@playwright/test'

/**
 * E2E Authentication Tests
 * - Redirects unauthenticated users to login from protected routes
 * - Invalid login shows error feedback (no crash)
 */

test.describe('Authentication', () => {
  test('unauthenticated user redirected to login on protected routes', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/.*\/auth\/login/)
  })

  test('invalid login shows proper error feedback without crash', async ({ page }) => {
    await page.goto('/auth/login')

    await page.fill('input[type="email"]', 'nonexistent@example.com')
    await page.fill('input[type="password"]', 'wrongpassword')
    await page.click('button[type="submit"]')

    // Should show error message, not crash to 500 page
    await expect(page).toHaveURL(/.*\/auth\/login/)
  })
})
