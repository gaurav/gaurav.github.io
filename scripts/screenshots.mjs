#!/usr/bin/env node
// Capture the main pages in Chromium and Firefox, at desktop and phone widths,
// plus the CV as it prints, into screenshots/ (which git ignores). Used to
// review the design without opening a browser.
//
//   npm run build && npm run screenshots [-- /cv/ /projects/translator/]

import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium, firefox } from '@playwright/test';

const PORT = 4398;
const BASE = `http://localhost:${PORT}`;
const OUT = 'screenshots';

const DEFAULT_PAGES = [
  '/',
  '/cv/',
  '/cv/?detail=3',
  '/projects/',
  '/projects/translator/',
  '/publications/',
  '/places/',
  '/roles/renci-semantic-web-technologist/',
  '/organizations/renci/',
  '/topics/scala/',
];
const VIEWPORTS = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };

const pages = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_PAGES;
const fileName = (path) => path.replace(/^\/|\/$/g, '').replace(/[^a-z0-9]+/gi, '-') || 'home';

// --ignore-lock keeps the server in the foreground; see playwright.config.ts.
const server = spawn('npx', ['astro', 'preview', '--port', String(PORT), '--ignore-lock'], { stdio: 'ignore' });
try {
  for (let attempt = 0; ; attempt++) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {
      if (attempt > 50) throw new Error('The preview server did not start. Run `npm run build` first.');
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  for (const [browserName, launcher] of Object.entries({ chromium, firefox })) {
    const browser = await launcher.launch();
    for (const [viewportName, viewport] of Object.entries(VIEWPORTS)) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      for (const path of pages) {
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        await page.screenshot({ path: `${OUT}/${fileName(path)}.${viewportName}.${browserName}.png`, fullPage: true });
      }
      await context.close();
    }
    if (browserName === 'chromium') {
      // Only Chromium can print to PDF.
      const page = await browser.newPage();
      for (const [name, path] of [['cv-short', '/cv/'], ['cv-full', '/cv/?detail=3']]) {
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        await page.emulateMedia({ media: 'print' });
        await page.pdf({ path: `${OUT}/${name}.print.pdf`, format: 'Letter' });
      }
    }
    await browser.close();
  }
  console.log(`Wrote screenshots of ${pages.length} page(s) to ${OUT}/`);
} finally {
  server.kill();
}
