import { expect, test } from '@playwright/test'

test.describe('dialog and command palette accessibility', () => {
  test('Dialog traps focus, closes on Escape, and restores focus to trigger', async ({
    page,
  }) => {
    await page.goto('/discover')

    const shortcutsTrigger = page.getByRole('button', {
      name: 'Keyboard shortcuts',
    })
    await shortcutsTrigger.focus()
    await shortcutsTrigger.click()

    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    const closeBtn = dialog.getByRole('button', {
      name: 'Close shortcuts help',
    })
    await expect(closeBtn).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(closeBtn).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(shortcutsTrigger).toBeFocused()
  })

  test('CommandPalette opens and closes via keyboard and navigates on selection', async ({
    page,
  }) => {
    await page.goto('/discover')

    const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'
    await page.keyboard.press(`${modifier}+k`)

    const palette = page.getByRole('dialog', { name: 'Command palette' })
    await expect(palette).toBeVisible()

    const search = palette.getByRole('combobox', { name: 'Search commands' })
    await expect(search).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(palette).toBeHidden()

    await page.keyboard.press(`${modifier}+k`)
    await expect(palette).toBeVisible()
    await search.fill('tracker')
    await palette.getByText('Open my tracker').click()

    await expect(palette).toBeHidden()
    await expect(page).toHaveURL(/\/tracker$/)
  })
})
