import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { auditControlNames, formatControlNameFailures } from './control-names';

const NARROW = { width: 390, height: 844 };
async function boot(page: Page, _theme: 'dark'): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('.');
  await expect(page.locator('#challenge #student-code')).toBeVisible();
}
async function scan(page: Page, state: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 5) })), state).toEqual([]);
  expect(formatControlNameFailures(await auditControlNames(page)), `${state}: controls named only by placeholder/title`).toEqual([]);
}

/** The Python Challenge, driven the way a student drives it. */
async function select(page: Page, id: string): Promise<void> {
  await page.locator('#student-exercise').selectOption(id);
}
async function loadWorked(page: Page): Promise<void> {
  const disclosure = page.locator('#student-worked');
  if ((await disclosure.getAttribute('open')) === null) await disclosure.locator('summary').click();
  await page.locator('#student-load-worked').click();
}
async function runBatch(page: Page, trials: number): Promise<number> {
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

test.describe('Python Challenge', () => {
  test.setTimeout(300_000);

  test('standard name, order, place, lazy runtime and the old link stay exact', async ({ page }) => {
    const python: string[] = [];
    page.on('request', (request) => { if (request.url().includes('/pyodide/')) python.push(request.url()); });
    await boot(page, 'dark');
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveText('🎯 Challenge — write your own attack in Python and measure it →');
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveAttribute('href', '#challenge');
    await expect(page.locator('.exhibit-strip-item').last()).toHaveAttribute('href', '#challenge');
    // Last after the exhibits, before Further reading.
    expect(await page.locator('#exhibit > section, #challenge, #further-reading').evaluateAll((nodes) => nodes.slice(-2).map((node) => node.id))).toEqual(['challenge', 'further-reading']);
    const panel = page.locator('#challenge');
    await expect(panel.locator('h2')).toHaveText('Challenge');
    await expect(panel.locator('.challenge-kind')).toHaveText('Predict');
    await expect(panel.locator('.challenge-level')).toHaveText('Advanced');
    await expect(panel).toHaveAttribute('data-runner-release', '2026.12.10.1');
    await expect(panel).toHaveAttribute('data-language', 'python');
    await expect(page.locator('input[name="student-language"]')).toHaveCount(0);
    await expect(page.locator('#student-code')).toHaveValue(/^def predict\(scenario\) -> int:/);
    expect(await panel.locator('[data-challenge-part]').evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.challengePart)))
      .toEqual(['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit']);
    await expect(page.locator('#student-python-kit a')).toHaveAttribute('href', 'next-number-python-kit.zip');
    expect((await page.request.get('./next-number-python-kit.zip')).ok()).toBe(true);
    for (const anchor of ['attack-challenge', 'student-adversary', 'challenge']) {
      await page.goto('about:blank');
      await page.goto(`./#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(panel.locator('h2')).toBeInViewport();
    }
    await page.goto('about:blank');
    await page.goto('.');
    await page.evaluate(() => { location.hash = 'attack-challenge'; });
    await expect(page).toHaveURL(/#challenge$/);
    await expect(panel.locator('h2')).toBeInViewport();
    expect(python).toEqual([]);
  });

  test('says that it now takes Python, and an old JavaScript program is an error and not a loss', async ({ page }) => {
    await boot(page, 'dark');
    await expect(page.locator('[data-challenge-part="intro"]')).toContainText('This Challenge now takes Python');
    await expect(page.locator('[data-challenge-part="intro"]')).toContainText('no longer runs here and has to be rewritten in Python');
    await page.locator('#student-code').fill('async function attack(oracle) {\n  const { outputs: [a, b] } = await oracle.outputs(null);\n  return b;\n}');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
    await expect(page.locator('#student-state')).toContainText('SyntaxError');
    await expect(page.locator('#student-completed')).toHaveText('0');
    await expect(page.locator('#student-errors')).toHaveText('1');
  });

  test('worked programs reach their predictions; the control holds', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await boot(page, 'dark');
    await select(page, 'next-toy');
    await loadWorked(page);
    await expect(page.locator('#student-reference-values')).toContainText('Success 1.');
    expect(await runBatch(page, 10)).toBe(10);
    const download = page.waitForEvent('download');
    await page.locator('#student-export').click();
    const path = await (await download).path();
    if (!path) throw new Error('Export did not create a local download.');
    const report = JSON.parse(await readFile(path, 'utf8'));
    expect(report.counts).toMatchObject({ completed: 10, errors: 0 });
    await select(page, 'next-java');
    await loadWorked(page);
    expect(await runBatch(page, 10)).toBe(10);
    await select(page, 'next-chacha');
    await loadWorked(page);
    expect(await runBatch(page, 10)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('invalid calls and answers abort the batch', async ({ page }) => {
    await boot(page, 'dark');
    await select(page, 'next-toy');
    // Each stopped batch must say why, in the words the challenger or the runner uses.
    for (const [code, message] of [
      ['def predict(scenario) -> int:\n    scenario.outputs(None)\n    return 1.5\n', 'Return the next output as an integer from -2147483648 to 2147483647.'],
      ['def predict(scenario) -> int:\n    scenario.outputs(None)\n    scenario.outputs(None)\n    return 0\n', 'This game shows its outputs once.'],
      ['def predict(scenario) -> int:\n    try:\n        scenario.outputs(1)\n    except Exception:\n        pass\n    return 0\n', 'Call outputs(None).'],
      ['def predict(scenario) -> int:\n    return 2 ** 60\n', 'too large to send'],
      ['def predict(scenario) -> int:\n    return True\n', 'Return the next output as an integer from -2147483648 to 2147483647.'],
      ["def predict(scenario) -> int:\n    raise ValueError('student boom')\n", 'student boom'],
    ] as const) {
      await page.locator('#student-code').fill(code);
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toContainText(message, { timeout: 180_000 });
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error');
      await expect(page.locator('#student-completed')).toHaveText('0');
      await expect(page.locator('#student-errors')).toHaveText('1');
      await expect(page.locator('#student-export')).toBeDisabled();
    }
    // The rules promise a 4-second limit per game.
    await page.locator('#student-code').fill('def predict(scenario) -> int:\n    scenario.outputs(None)\n    while True:\n        pass\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
    await expect(page.locator('#student-state')).toContainText('exceeded its 4000 ms time limit');
    await expect(page.locator('#student-errors')).toHaveText('1');
    // The runner recovers for the next run.
    await select(page, 'next-toy');
    await loadWorked(page);
    expect(await runBatch(page, 10)).toBe(10);
  });

  test('edits retire a result, a rerun is a new experiment, and a double click runs once', async ({ page }) => {
    await boot(page, 'dark');
    await page.locator('#student-trials').fill('10');
    await page.locator('#student-run').click();
    await page.locator('#student-run').dispatchEvent('click');
    const state = page.locator('#student-state');
    await expect(state).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    await expect(page.locator('#student-batches-attempted')).toHaveText('1');
    expect(Number(await page.locator('#student-wins').textContent())).toBe(0); // the starter loses
    const first = await state.getAttribute('data-run-id');
    await page.locator('#student-code').dispatchEvent('input');
    await expect(state).toHaveAttribute('data-state', 'complete');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-batches-attempted')).toHaveText('2', { timeout: 180_000 });
    await expect(state).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    expect(await state.getAttribute('data-run-id')).not.toBe(first);
    await page.locator('#student-code').fill('def predict(scenario) -> int:\n    return 0\n');
    await expect(state).toHaveAttribute('data-state', 'retired');
  });

  test('a shared link holds the code in the fragment only and never runs it; an oversized one is refused', async ({ page, context }) => {
    await boot(page, 'dark');
    const source = 'def predict(scenario) -> int:\n    return 7\n';
    await page.locator('#student-code').fill(source);
    await page.locator('#student-share').click();
    const link = await page.locator('#student-share-link').inputValue();
    expect(new URL(link).search).toBe('');
    expect(new URL(link).hash.startsWith('#share=')).toBe(true);
    const second = await context.newPage();
    const requests: string[] = [];
    second.on('request', (request) => requests.push(request.url()));
    await second.goto(link);
    await expect(second.locator('#student-code')).toHaveValue(source);
    await expect(second.locator('#student-attempted')).toHaveText('0');
    expect(requests.filter((url) => url.includes('share=') || url.includes('/pyodide/'))).toEqual([]);
    await page.locator('#student-code').fill(`# ${'x'.repeat(9000)}\n${source}`);
    await page.locator('#student-share').click();
    await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
  });

  test('when Python cannot be loaded the page says so, links the kit, and a later run works', async ({ page }) => {
    await page.route('**/pyodide/**', (route) => route.fulfill({ status: 404, body: 'gone' }));
    await boot(page, 'dark');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toContainText('Python could not be loaded', { timeout: 60_000 });
    await expect(page.locator('#student-python-fallback a')).toHaveAttribute('href', 'next-number-python-kit.zip');
    await page.unroute('**/pyodide/**');
    await loadWorked(page);
    expect(await runBatch(page, 10)).toBe(10);
  });

  for (const viewport of [{ width: 1280, height: 900 }, NARROW]) {
    test(`challenge states pass the lab's accessibility gate at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await boot(page, 'dark');
      await page.locator('#challenge').scrollIntoViewIfNeeded();
      // The page's own control styles must not break the runner's layout.
      const label = await page.locator('#student-code-label').boundingBox();
      const reset = await page.locator('#student-reset').boundingBox();
      if (!label || !reset) throw new Error('code label or reset button not rendered');
      expect(label.width).toBeGreaterThan(150);
      const overlap = label.x < reset.x + reset.width && reset.x < label.x + label.width && label.y < reset.y + reset.height && reset.y < label.y + label.height;
      expect(overlap, 'Restore starter overlaps the code label').toBe(false);
      // A wrapped Python line looks less indented than it is, so code scrolls sideways inside its own box instead.
      for (const code of ['#student-code', '#student-worked .student-reference-code']) {
        expect(await page.locator(code).first().evaluate((node) => getComputedStyle(node).whiteSpace), code).toBe('pre');
      }
      await scan(page, 'challenge ready');
      await select(page, 'next-toy');
      await loadWorked(page);
      await page.locator('#student-step').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 180_000 });
      await scan(page, 'worked attack, one committed game');
      await page.locator('#student-code').fill('def predict(scenario) -> int:\n    scenario.outputs(1)\n    return 0\n');
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
      await scan(page, 'oracle error');
    });
  }
});
