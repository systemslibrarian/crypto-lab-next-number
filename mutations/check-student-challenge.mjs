/**
 * Python Challenge: every mutation below breaks the CHALLENGER or the
 * CHECKER (never the display), and each must be caught by a named owning
 * assertion in an executed test. Syntax, import and unrelated runtime failures
 * do not count. Adapted from crypto-lab-nonce-collision's runner of the same
 * name; the restored source must pass the same tests it passed before.
 *
 * Writes test-results/student-challenge-mutations.json as evidence.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'next-number-challenge-mutations-'));
const C = "src/challenge/next-output.ts";
const TESTS = ["src/challenge/next-output.test.ts"];
const digest = (text) => createHash('sha256').update(text).digest('hex');
const originals = Object.fromEntries([C].map((file) => [file, readFileSync(join(root, file), 'utf8')]));
const lockedRunner = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages['node_modules/crypto-lab-hidden-bit'];

/** Each mutation names the test title that must fail with an assertion. */
const owners = {
  "scorer accepts every answer": "shows the first two outputs and scores only the third",
  "scores the second output": "shows the first two outputs and scores only the third",
  "shows the scored output": "shows the first two outputs and scores only the third",
  "shows all three outputs": "shows the first two outputs and scores only the third",
  "biased toy seed": "draws a uniform toy seed by rejection and steps the exhibit\u2019s rule",
  "toy third output steps from the wrong state": "draws a uniform toy seed by rejection and steps the exhibit\u2019s rule",
  "Java seed of 40 bits": "gives three consecutive nextInt() values from a 48-bit seed",
  "ChaCha20 words read big-endian": "gives the first three little-endian words of RFC 8439 ChaCha20",
  "ChaCha20 under a fixed nonce": "gives the first three little-endian words of RFC 8439 ChaCha20",
  "second outputs call permitted": "shows outputs once, refuses other arguments, and the failure is fatal",
  "outputs called with another argument": "shows outputs once, refuses other arguments, and the failure is fatal",
  "forgotten sticky failure": "shows outputs once, refuses other arguments, and the failure is fatal",
  "answer above int32 accepted": "accepts only an int32 answer",
  "fractional answer accepted": "accepts only an int32 answer",
  "scored with a query outstanding": "rejects a result while a query is outstanding, and closes after finish",
  "game stays open after finish": "rejects a result while a query is outstanding, and closes after finish",
  "answer below int32 accepted": "accepts only an int32 answer",
  "default seeds are all zero bytes": "draws every game from crypto.getRandomValues by default",
  "a loss is titled as a win": "reports the result, the call and the three outputs after the game",
  "record repeats the second output as the third": "reports the result, the call and the three outputs after the game",
};

/** [name, [[file, before, after], ...]] — each anchor must occur exactly once. */
const mutations = [
  ["scorer accepts every answer", [[C, "const won = guess === third;", "const won = guess === third || guess !== third;"]]],
  ["scores the second output", [[C, "const won = guess === third;", "const won = guess === second;"]]],
  ["shows the scored output", [[C, "return { generator, outputs: [first, second] };", "return { generator, outputs: [second, third] };"]]],
  ["shows all three outputs", [[C, "return { generator, outputs: [first, second] };", "return { generator, outputs: [first, second, third] };"]]],
  ["biased toy seed", [[C, "if (v < 60000) return v % 10000;", "return v % 10000;"]]],
  ["toy third output steps from the wrong state", [[C, "return [s1, s2, toyNext(s2)];", "return [s1, s2, toyNext(s1)];"]]],
  ["Java seed of 40 bits", [[C, "const seed = fresh(platform, 6).reduce(", "const seed = fresh(platform, 6).subarray(1).reduce("]]],
  ["ChaCha20 words read big-endian", [[C, "stream.getInt32(8, true)", "stream.getInt32(8, false)"]]],
  ["ChaCha20 under a fixed nonce", [[C, "chachaBytes(fresh(platform, 32), fresh(platform, 12), 12)", "chachaBytes(fresh(platform, 32), new Uint8Array(12), 12)"]]],
  ["second outputs call permitted", [[C, "if (used >= 1) throw", "if (used >= 2) throw"]]],
  ["outputs called with another argument", [[C, "if (raw !== null) throw", "if (raw === undefined) throw"]]],
  ["forgotten sticky failure", [[C, "if (failure) throw failure;", "if (false) throw failure;"]]],
  ["answer above int32 accepted", [[C, "raw > INT32_MAX)", "raw > INT32_MAX + 1)"]]],
  ["fractional answer accepted", [[C, "!Number.isInteger(raw) || ", ""]]],
  ["scored with a query outstanding", [[C, "if (pending !== 0) return fail(", "if (false) return fail("]]],
  ["game stays open after finish", [[C, "if (closed) throw new Error('This game is already closed.');", "if (closed && failure) throw new Error('This game is already closed.');"]]],
  ["answer below int32 accepted", [[C, "raw < INT32_MIN ", "raw < INT32_MIN - 1 "]]],
  ["default seeds are all zero bytes", [[C, "randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n))", "randomBytes: (n) => new Uint8Array(n)"]]],
  ["a loss is titled as a win", [[C, "title: won ? 'Next output predicted exactly' : 'Not the next output',", "title: 'Next output predicted exactly',"]]],
  ["record repeats the second output as the third", [[C, "record: { generator, outputs: [first, second, third] },", "record: { generator, outputs: [first, second, second] },"]]],
];

const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: 0,
  baselineBuildPassed: false,
  validationCommand: 'npm run build',
  sources: Object.fromEntries(Object.entries(originals).map(([file, text]) => [file, digest(text)])),
  testsSha256: Object.fromEntries(TESTS.map((file) => [file, digest(readFileSync(join(root, file), 'utf8'))])),
  runnerSha256: digest(readFileSync(fileURLToPath(import.meta.url), 'utf8')),
  sharedRunner: { resolved: lockedRunner.resolved, integrity: lockedRunner.integrity },
  mutations: [],
  restoredPassed: 0,
  restored: false,
  allKilled: false,
};

function requireBuild(label) {
  const result = spawnSync('npm', ['run', 'build'], { cwd: temporary, encoding: 'utf8', timeout: 300_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${label} did not typecheck and build: ${result.error ?? result.stdout + result.stderr}`);
}

function runTests() {
  const reportPath = join(temporary, 'mutation-test-report.json');
  rmSync(reportPath, { force: true });
  const result = spawnSync(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'run', ...TESTS, '--reporter=json', `--outputFile=${reportPath}`, '--maxWorkers=2'], {
    cwd: temporary, encoding: 'utf8', timeout: 600_000, maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  let report;
  try { report = JSON.parse(readFileSync(reportPath, 'utf8')); }
  catch { throw new Error(`Vitest did not return a test report: ${result.stderr}\n${result.stdout.slice(-1500)}`); }
  const failedAssertions = report.testResults.flatMap((file) => file.assertionResults
    .filter((test) => test.status === 'failed')
    .map((test) => ({ name: test.fullName, messages: test.failureMessages })));
  return { code: result.status, report, failedAssertions };
}

const restoreAll = () => { for (const [file, text] of Object.entries(originals)) writeFileSync(join(temporary, file), text); };
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report']);

try {
  cpSync(root, temporary, { recursive: true, filter: (src) => !SKIP.has(src.slice(root.length + 1).split(/[\\/]/)[0]) });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  requireBuild('Baseline');
  evidence.baselineBuildPassed = true;
  const baseline = runTests();
  if (baseline.code !== 0 || baseline.report.numPassedTests < 1) throw new Error('Baseline tests must pass before checking mutations.');
  evidence.baselinePassed = baseline.report.numPassedTests;
  console.log(`Baseline: ${baseline.report.numPassedTests} tests passed.`);
  for (const [name, edits] of mutations) {
    restoreAll();
    for (const [file, before, after] of edits) {
      const current = readFileSync(join(temporary, file), 'utf8');
      if (current.split(before).length !== 2) throw new Error(`Mutation anchor must occur exactly once: ${name}`);
      writeFileSync(join(temporary, file), current.replace(before, after));
    }
    requireBuild(`Mutation ${name}`);
    const result = runTests();
    if (result.code === 0) throw new Error(`SURVIVED: ${name}`);
    const owner = result.failedAssertions.find((test) => test.name.endsWith(owners[name]));
    if (!owner || !owner.messages.some((message) => /AssertionError|promise resolved .*instead of rejecting|expected .* to (throw|be|equal)/s.test(message))) {
      throw new Error(`Mutation ${name} did not fail its named owning assertion (${owners[name]}); failures were: ${result.failedAssertions.map((t) => t.name).join(' | ')}`);
    }
    evidence.mutations.push({
      name,
      owner: owner.name,
      failureMessages: owner.messages.map((m) => m.slice(0, 600)),
      otherFailures: result.failedAssertions.filter((t) => t !== owner).map((t) => t.name),
      typecheckPassed: true,
      buildPassed: true,
      mutatedSha256: Object.fromEntries(edits.map(([file]) => [file, digest(readFileSync(join(temporary, file), 'utf8'))])),
      killed: true,
    });
    console.log(`KILLED: ${name} (${owner.name}).`);
  }
  restoreAll();
  requireBuild('Restoration');
  const restored = runTests();
  evidence.restoredPassed = restored.report.numPassedTests;
  evidence.restored = restored.code === 0 && evidence.restoredPassed === evidence.baselinePassed
    && Object.entries(originals).every(([file, text]) => digest(readFileSync(join(temporary, file), 'utf8')) === digest(text)
      && digest(readFileSync(join(root, file), 'utf8')) === digest(text));
  if (!evidence.restored) throw new Error('The restored tests or original source integrity check failed.');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.log(`All ${mutations.length} challenger and checker mutations were detected by executed tests; restored source passes ${evidence.restoredPassed} tests.`);
} finally {
  mkdirSync(join(root, 'test-results'), { recursive: true });
  writeFileSync(join(root, 'test-results/student-challenge-mutations.json'), JSON.stringify(evidence, null, 2) + '\n');
  rmSync(temporary, { recursive: true, force: true });
}
