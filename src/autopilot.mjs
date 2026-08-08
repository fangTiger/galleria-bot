#!/usr/bin/env node

import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

import { planFlorinRoute } from './planner.mjs';
import {
  compileSegment,
  createFrameScheduler,
  isValidEthAddress,
  parseFlorinCounter,
} from './runner-logic.mjs';
import { createWorld } from './world.mjs';

const GAME_URL = 'https://galleria.theflorentines.xyz/';
const VIEWPORT = { width: 1280, height: 800 };
const VIEWPORT_STRAFE_FACTOR = (VIEWPORT.width / VIEWPORT.height) * 0.5;
const DEFAULT_BUNDLED_MODULES = path.join(
  homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules',
);

function parseArgs(argv) {
  const options = {
    address: '',
    dryRun: false,
    headless: false,
    noSubmit: false,
    timeScale: 1,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--address') options.address = argv[++index] ?? '';
    else if (argument === '--dry-run') options.dryRun = true;
    else if (argument === '--headless') options.headless = true;
    else if (argument === '--no-submit') options.noSubmit = true;
    else if (argument === '--time-scale') options.timeScale = Number(argv[++index]);
    else throw new Error(`Unknown argument: ${argument}`);
  }

  if (!Number.isFinite(options.timeScale) || options.timeScale <= 0) {
    throw new Error('--time-scale must be a positive number');
  }
  if (!options.dryRun && !options.noSubmit && !isValidEthAddress(options.address)) {
    throw new Error('A valid --address 0x… value is required when submission is enabled');
  }
  return options;
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (localError) {
    const moduleRoot = process.env.CODEX_BUNDLED_NODE_MODULES || DEFAULT_BUNDLED_MODULES;
    try {
      const requireFromBundle = createRequire(path.join(moduleRoot, 'package.json'));
      return requireFromBundle('playwright');
    } catch (bundledError) {
      throw new Error(
        'Playwright is unavailable. Run `npm install` or set CODEX_BUNDLED_NODE_MODULES.',
        { cause: bundledError ?? localError },
      );
    }
  }
}

async function readCounter(page) {
  return parseFlorinCounter(await page.locator('body').innerText());
}

async function releaseMovementKeys(page) {
  for (const key of ['w', 'a', 's', 'd', 'Shift']) {
    await page.keyboard.up(key).catch(() => {});
  }
}

async function holdFrames(page, action) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
  if (action.sprint) await page.keyboard.down('Shift');
  await page.keyboard.down(action.key);
  try {
    await page.evaluate((frames) => new Promise((resolve) => {
      let remaining = frames;
      const tick = () => {
        remaining -= 1;
        if (remaining <= 0) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), action.frames);
  } finally {
    await page.keyboard.up(action.key).catch(() => {});
    if (action.sprint) await page.keyboard.up('Shift').catch(() => {});
  }
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
}

async function measureFrameInterval(page, sampleCount = 30) {
  return page.evaluate((samples) => new Promise((resolve) => {
    const timestamps = [];
    const tick = (timestamp) => {
      timestamps.push(timestamp);
      if (timestamps.length <= samples) {
        requestAnimationFrame(tick);
        return;
      }
      const intervals = timestamps.slice(1).map((value, index) => value - timestamps[index]);
      intervals.sort((a, b) => a - b);
      resolve(intervals[Math.floor(intervals.length / 2)]);
    };
    requestAnimationFrame(tick);
  }), sampleCount);
}

async function runSegments(page, segments, scheduler) {
  for (const segment of segments) {
    await holdFrames(page, scheduler.schedule(segment));
  }
}

async function recoverFlorin(page, expectedCount, frameIntervalMs) {
  const probes = [
    { direction: 'E', cells: 1 },
    { direction: 'W', cells: 2 },
    { direction: 'E', cells: 1 },
    { direction: 'S', cells: 1 },
    { direction: 'N', cells: 2 },
    { direction: 'S', cells: 1 },
  ];

  for (const probe of probes) {
    const action = compileSegment(probe, {
      sprint: false,
      strafeFactor: VIEWPORT_STRAFE_FACTOR,
    });
    await holdFrames(page, {
      key: action.key,
      frames: Math.max(1, Math.round((action.durationMs * 0.38) / frameIntervalMs)),
      sprint: action.sprint,
    });
    const count = await readCounter(page);
    if (count !== null && count >= expectedCount) return count;
  }
  return readCounter(page);
}

async function launchBrowser(chromium, headless) {
  const options = {
    headless,
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  };

  try {
    return await chromium.launch({ ...options, channel: 'chrome' });
  } catch (chromeError) {
    try {
      return await chromium.launch(options);
    } catch (bundledError) {
      throw new Error('Could not launch Google Chrome or bundled Chromium', {
        cause: bundledError ?? chromeError,
      });
    }
  }
}

async function saveEvidence(page, name) {
  const artifactDirectory = path.resolve('artifacts');
  await mkdir(artifactDirectory, { recursive: true });
  const screenshotPath = path.join(artifactDirectory, `${name}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: true });
  return screenshotPath;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const world = createWorld();
  const route = planFlorinRoute(world.map, world.startCell, world.florins);
  const totalSegments = route.visits.reduce((sum, visit) => sum + visit.segments.length, 0);

  console.log(`World: ${world.size}x${world.size}`);
  console.log(`Florins: ${world.florins.length}`);
  console.log(`Route: ${route.totalSteps} grid steps in ${totalSegments} segments`);

  if (options.dryRun) return;

  const { chromium } = await loadPlaywright();
  const browser = await launchBrowser(chromium, options.headless);
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  let submitted = false;

  try {
    await page.goto(GAME_URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.locator('canvas').waitFor({ state: 'visible', timeout: 30_000 });
    await page.bringToFront();
    await page.waitForTimeout(2_000);

    const frameIntervalMs = await measureFrameInterval(page);
    const scheduler = createFrameScheduler({
      frameIntervalMs: frameIntervalMs / options.timeScale,
      strafeFactor: VIEWPORT_STRAFE_FACTOR,
    });
    console.log(`Measured animation frame interval: ${frameIntervalMs.toFixed(3)} ms`);

    const initialCount = await readCounter(page);
    if (initialCount !== 0) {
      throw new Error(`Expected a fresh 0 / 33 game, found ${initialCount ?? 'no HUD counter'}`);
    }

    console.log('Driving with the title overlay left open; Pointer Lock is not required.');
    for (let index = 0; index < route.visits.length; index += 1) {
      const visit = route.visits[index];
      const expectedCount = index + 1;
      await runSegments(page, visit.segments, scheduler);
      await page.waitForTimeout(120);

      let count = await readCounter(page);
      if (count === null || count < expectedCount) {
        console.log(`Florin ${expectedCount}: counter=${count}; running local recovery sweep.`);
        count = await recoverFlorin(page, expectedCount, frameIntervalMs);
      }
      if (count === null || count < expectedCount) {
        throw new Error(
          `Lost route near target ${visit.target.x},${visit.target.y}: expected >=${expectedCount}, found ${count}`,
        );
      }
      console.log(`Florin progress: ${count}/33 at ${visit.target.x},${visit.target.y}`);
    }

    await page.getByText('Wow, you did it!', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 });
    const completionScreenshot = await saveEvidence(page, 'galleria-complete');
    console.log(`Completion confirmed: ${completionScreenshot}`);

    if (options.noSubmit) {
      console.log('Submission disabled by --no-submit.');
      return;
    }

    const addressInput = page.getByPlaceholder('0x…');
    await addressInput.fill(options.address);
    await page.getByRole('button', { name: 'Submit Wallet →' }).click();
    await page.getByText('Recorded', { exact: false }).waitFor({ state: 'visible', timeout: 20_000 });
    submitted = true;
    const recordedScreenshot = await saveEvidence(page, 'galleria-recorded');
    console.log(`Address recorded: ${options.address}`);
    console.log(`Submission evidence: ${recordedScreenshot}`);
  } catch (error) {
    await releaseMovementKeys(page);
    const failureScreenshot = await saveEvidence(page, 'galleria-failure').catch(() => null);
    if (failureScreenshot) console.error(`Failure screenshot: ${failureScreenshot}`);
    throw error;
  } finally {
    await releaseMovementKeys(page);
    if (!submitted && !options.noSubmit) console.error('No address was submitted.');
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}

main().catch((error) => {
  console.error(error.stack || error.message || error);
  process.exitCode = 1;
});
