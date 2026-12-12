// The optional browser tests also work on a minimal Linux runner without system NSS.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const child = require('node:child_process');
const chrome = require('@sparticuz/chromium');
const { chromium } = require('playwright-core');

module.exports = async function launch() {
  if (process.env.BROWSER_PATH)
    return chromium.launch({
      executablePath: process.env.BROWSER_PATH,
      headless: true,
      args: ['--enable-unsafe-swiftshader'],
    });
  const env = { ...process.env };
  const archive = path.resolve('node_modules/@sparticuz/chromium/bin/al2023.tar.br');
  if (process.platform === 'linux' && process.arch === 'x64' && fs.existsSync(archive)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'starwake-chrome-'));
    child.execFileSync('tar', ['-C', tmp, '-xf', '-'], {
      input: zlib.brotliDecompressSync(fs.readFileSync(archive)),
    });
    env.LD_LIBRARY_PATH = [process.env.LD_LIBRARY_PATH, path.join(tmp, 'lib')].filter(Boolean).join(':');
    process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
  }
  return chromium.launch({
    executablePath: await chrome.executablePath(),
    args: chrome.args,
    headless: true,
    env,
  });
};
