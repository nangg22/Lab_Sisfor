import { test, expect } from '@playwright/test'

/**
 * E2E Booking Flow Tests
 * - Booking page requires authentication
 * - Slots API responds without crash
 */

test.describe('Booking Flow', () => {
  test('booking page requires authentication', async ({ page }) => {
    await page.goto('/bookings/new')

    // Should redirect to login page since booking form requires authentication
    await expect(page).toHaveURL(/.*\/auth\/login/)
  })

  test('slots API endpoint responds without crash', async ({ page }) => {
    const response = await page.request.get(
      '/api/bookings/slots?laboratoryId=test&date=2026-12-25&startTime=08:00&endTime=09:00'
    )
    // Should respond (either 200 or 404/422 for missing lab, but not 500)
    expect(response.status()).not.toBe(500)
  })
})
