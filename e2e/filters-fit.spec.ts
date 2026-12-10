import { expect, test } from '@playwright/test'
const OUT = 'test-results/shots/charts'

for (const width of [1280, 1440]) {
  test(`dashboard filters fit one row @${String(width)}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/login')
    await page.getByLabel('Email address').fill('admin@erm.local')
    await page.getByLabel('Password').fill('Admin#2026')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL(/\/dashboard/)
    await page.goto('/dashboard')
    await page.waitForTimeout(600)

    const rows = await page.locator('.dash-filters label').evaluateAll((nodes) => {
      const tops = nodes.map((node) => Math.round(node.getBoundingClientRect().top))
      return { count: nodes.length, rows: new Set(tops).size }
    })
    expect(rows.count).toBe(8)
    expect(rows.rows, 'filter rows').toBe(1)

    // Nothing clipped inside a control.
    const clipped = await page.locator('.dash-filters select, .dash-filters input').evaluateAll((nodes) =>
      nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).length,
    )
    expect(clipped).toBe(0)

    await page.locator('.dash-filters').screenshot({ path: `${OUT}/filters-${String(width)}.png` })
  })
}
