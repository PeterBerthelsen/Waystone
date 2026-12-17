// GitHub's Linux runners use a software GPU for local Three.js fixtures.
// Keep software rendering flags scoped to these isolated test browsers.
const software = process.platform === 'linux' && process.env.CI === 'true'
export const chromeOptions = {
  channel: 'chrome',
  args: software
    ? [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
      ]
    : [],
}
export const actionTimeout = (localMs) =>
  software ? Math.max(45000, localMs) : localMs
