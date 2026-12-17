import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { manifest, validate } from '../core/contract.js'
import { compileHTML } from './bundle.js'
const g = validate(
  JSON.parse(readFileSync(process.argv[2] || 'content/examples/match3.json')),
)
const m = manifest(g)
if (['room', 'hub'].includes(m.profile))
  throw Error('This shell embeds an offline game. Use a local profile.')
const title = g.title.replace(/[^a-z0-9 -]/gi, '').trim() || 'Waystone'
const data = await compileHTML(g)
for (const sdk of ['macosx', 'iphonesimulator']) {
  const mac = sdk === 'macosx',
    root = 'dist/' + sdk + '/' + title + '.app',
    dir = root + (mac ? '/Contents' : '')
  const bin = dir + (mac ? '/MacOS' : ''),
    res = dir + (mac ? '/Resources' : '')
  mkdirSync(bin, { recursive: true })
  mkdirSync(res, { recursive: true })
  const plist = {
    CFBundleName: title,
    CFBundleIdentifier: 'local.waystone.g' + m.content,
    CFBundleExecutable: 'Game',
    CFBundlePackageType: 'APPL',
    CFBundleVersion: '1',
    CFBundleShortVersionString: '1.0',
    ...(mac
      ? { NSHighResolutionCapable: true, LSMinimumSystemVersion: '13.0' }
      : {
          UILaunchScreen: {},
          UIApplicationSceneManifest: {
            UIApplicationSupportsMultipleScenes: false,
            UISceneConfigurations: {
              UIWindowSceneSessionRoleApplication: [
                {
                  UISceneConfigurationName: 'Waystone',
                  UISceneDelegateClassName: 'GameScene',
                },
              ],
            },
          },
          UIDeviceFamily: [1, 2],
          MinimumOSVersion: '16.0',
          CFBundleSupportedPlatforms: ['iPhoneSimulator'],
        }),
  }
  writeFileSync(dir + '/Info.plist', JSON.stringify(plist))
  execFileSync('plutil', ['-convert', 'xml1', dir + '/Info.plist'])
  writeFileSync(res + '/index.html', data)
  execFileSync(
    'xcrun',
    [
      '--sdk',
      sdk,
      'clang',
      '-target',
      mac ? 'arm64-apple-macos13' : 'arm64-apple-ios16.0-simulator',
      '-fobjc-arc',
      '-O2',
      '-framework',
      'WebKit',
      '-framework',
      mac ? 'Cocoa' : 'UIKit',
      'native/Player.m',
      '-o',
      bin + '/Game',
    ],
    { stdio: 'inherit' },
  )
  execFileSync('codesign', ['--force', '-s', '-', root])
  execFileSync('codesign', ['--verify', '--strict', root])
  console.log(root, plist.CFBundleIdentifier)
}
