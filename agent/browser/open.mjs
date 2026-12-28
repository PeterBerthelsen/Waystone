import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export async function openBrowser(preferred, fail) {
  const load = createRequire(import.meta.url)
  try {
    load.resolve('playwright-core')
  } catch {
    // Keep the three-package build path independent of the browser driver.
    const win = process.platform === 'win32'
    const result = spawnSync(
      win ? 'npm.cmd' : 'npm',
      ['ci', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund'],
      {
        cwd: fileURLToPath(new URL('.', import.meta.url)),
        timeout: 120000,
        shell: win,
        encoding: 'utf8',
      },
    )
    if (result.status !== 0)
      fail(
        'REVIEW_SETUP',
        'The optional browser driver could not be installed.',
        'Check npm connectivity and run npm ci --prefix agent/browser.',
      )
  }
  const { chromium, webkit } = load('playwright-core')
  const options = preferred ? [preferred] : ['chrome', 'chromium', 'webkit']
  for (const name of options) {
    try {
      const engine = name === 'webkit' ? webkit : chromium
      const browser = await engine.launch(
        name === 'chrome' ? { channel: 'chrome' } : {},
      )
      return { name, browser }
    } catch {
      // Try another installed browser only when none was specified.
    }
  }
  fail(
    'REVIEW_BROWSER',
    'Could not start ' + options.join(' or ') + '.',
    'Use an installed Chrome or run npm ci and npx playwright install ' +
      (preferred === 'webkit' ? 'webkit' : 'chromium') +
      ' in the checkout.',
  )
}
