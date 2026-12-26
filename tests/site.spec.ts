import { expect, test } from '@playwright/test';
import { Parser } from 'n3';

/** Site-relative paths of every page in the sitemap. */
async function sitemapPaths(request: import('@playwright/test').APIRequestContext): Promise<string[]> {
  const xml = await (await request.get('/sitemap-0.xml')).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!).pathname);
}

test('every page loads without errors and has one h1', async ({ page, request }) => {
  test.slow();
  const paths = await sitemapPaths(request);
  expect(paths.length).toBeGreaterThan(50);

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`);
  });

  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('h1'), path).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test('no internal link is broken', async ({ page, request }) => {
  test.slow();
  const links = new Map<string, string>();
  for (const path of await sitemapPaths(request)) {
    await page.goto(path);
    const hrefs = await page.locator('a[href], link[rel="alternate"][href]').evaluateAll((elements) =>
      elements.map((element) => (element as HTMLAnchorElement | HTMLLinkElement).href),
    );
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin === new URL(page.url()).origin) links.set(url.pathname, path);
    }
  }
  expect(links.size).toBeGreaterThan(100);
  for (const [target, source] of links) {
    const response = await request.get(target);
    expect(response.status(), `${target}, linked from ${source}`).toBe(200);
  }
});

test('the front page links to my accounts with rel="me"', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page.locator('a[rel="me"]').evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
  for (const expected of [
    'https://github.com/gaurav',
    'https://orcid.org/0000-0003-0587-0454',
    'https://hachyderm.io/@gaurav',
    'https://bsky.app/profile/mrvaidya.bsky.social',
    'https://www.flickr.com/photos/ggvaidya',
    'https://en.wikipedia.org/wiki/User:Gaurav',
    'https://commons.wikimedia.org/wiki/User:Gaurav',
  ]) {
    expect(hrefs).toContain(expected);
  }
});

test('entity IRIs resolve to an element on the index page', async ({ page }) => {
  // https://www.ggvaidya.com/projects/#translator must lead somewhere.
  await page.goto('/projects/#translator');
  await expect(page.locator('#translator')).toBeVisible();
  await page.goto('/publications/#tdwg-2016-computable-clades');
  await expect(page.locator('#tdwg-2016-computable-clades')).toBeVisible();
  await page.goto('/#me');
  await expect(page.locator('#me')).toBeVisible();
});

test('the published graph parses and describes every page', async ({ request }) => {
  const turtle = await (await request.get('/data/all.ttl')).text();
  const quads = new Parser().parse(turtle);
  expect(quads.length).toBeGreaterThan(2000);

  const jsonld = await (await request.get('/data/all.jsonld')).json();
  expect(jsonld['@graph'].length).toBeGreaterThan(100);

  const subjects = new Set(quads.map((quad) => quad.subject.value));
  for (const path of await sitemapPaths(request)) {
    const match = path.match(/^\/(roles|organizations|places|projects|topics)\/([^/]+)\/$/);
    if (!match) continue;
    expect(subjects, path).toContain(`https://www.ggvaidya.com/${match[1]}/#${match[2]}`);
    for (const extension of ['ttl', 'jsonld', 'md']) {
      const response = await request.get(`/${match[1]}/${match[2]}.${extension}`);
      expect(response.status(), `${path} as ${extension}`).toBe(200);
    }
  }
});

test('each page embeds JSON-LD about its subject', async ({ page }) => {
  await page.goto('/projects/translator/');
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(data['@id']).toBe('https://www.ggvaidya.com/projects/#translator');
  expect(data.name).toBe('NCATS Biomedical Data Translator');
});

test('llms.txt and the Markdown CV are served', async ({ request }) => {
  const llms = await (await request.get('/llms.txt')).text();
  expect(llms).toContain('https://www.ggvaidya.com/cv.md');
  const cv = await (await request.get('/cv.md')).text();
  expect(cv).toContain('## Work experience');
  expect(cv).toContain('## Education');
});
