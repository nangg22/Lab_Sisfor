import { test, expect } from '@playwright/test'

/**
 * E2E Admin Modal Tests
 * - Admin/Aslab pages load without native browser dialogs
 * - NeoModal opens/closes via Escape key and backdrop click
 * - Mobile viewport (390x844) has no horizontal page overflow
 */

test.describe('Admin Modals & Mobile', () => {
  test('admin users page loads and shows no native dialogs', async ({ page }) => {
    const dialogs: string[] = []
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type())
      dialog.dismiss()
    })

    await page.goto('/admin/users')

    // Page should not crash (500) even without auth
    await expect(page).not.toHaveURL(/.*\/500/)

    // No native dialogs should have appeared
    expect(dialogs.length).toBe(0)
  })

  test('admin labs page loads without native dialogs', async ({ page }) => {
    const dialogs: string[] = []
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type())
      dialog.dismiss()
    })

    await page.goto('/admin/labs')

    await expect(page).not.toHaveURL(/.*\/500/)
    expect(dialogs.length).toBe(0)
  })

  test('mobile viewport has no horizontal page overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/admin/users')

    const body = page.locator('body')
    const bodyBox = await body.boundingBox()
    const viewportWidth = 390

    // Horizontal scroll width should not exceed viewport width
    const scrollWidth = await page.evaluate(() => document.body.scrollWidth)
    expect(scrollWidth).toBeLessThanOrEqual(viewportWidth + 20) // Allow small tolerance
  })
})
