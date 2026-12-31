/**
 * Checks that every file in src/customizations declares the upstream source it
 * overrides, at the same version required by package.json:
 *
 *   original: https://raw.githubusercontent.com/<org>/<repo>/<tag>/<path>
 *
 * For now it only reports warnings: it never fails because of the findings.
 *
 * Usage: node scripts/check-customizations.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'src/customizations';
const SOURCE_FILE = /\.(jsx?|tsx?|css|less|scss|overrides)$/;
const TEST_FILE = /\.test\.[jt]sx?$/;
const ORIGINAL =
  /\boriginal:\s*https:\/\/(?:raw\.githubusercontent\.com\/[^/\s]+\/([^/\s]+)|github\.com\/[^/\s]+\/([^/\s]+)\/blob)\/([^/\s]+)\/\S+/;

const pkg = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
);
const requirements = { ...pkg.peerDependencies, ...pkg.dependencies };

const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(path.join(dir, entry.name))
        : [path.join(dir, entry.name)],
    );

// Folder in src/customizations -> npm package that defines the version.
// "volto", "@root" and the "@plone/*" packages all live in the Volto monorepo.
const getPackageName = (relativePath) => {
  const [first, second] = relativePath.split('/');
  if (['volto', '@root', '@plone'].includes(first)) return '@plone/volto';
  return first.startsWith('@') ? `${first}/${second}` : first;
};

const checkFile = (file) => {
  const packageName = getPackageName(path.posix.relative(BASE, file));
  const required = requirements[packageName];
  const match = fs.readFileSync(path.join(ROOT, file), 'utf8').match(ORIGINAL);

  if (!match) {
    return {
      file,
      type: 'missing',
      message: 'missing "original: <url>" comment',
    };
  }
  const repo = match[1] || match[2];
  const found = match[3].replace(/^v(?=\d)/, '');

  if (!required) {
    return {
      file,
      type: 'unknown',
      message: `${packageName} is not in package.json dependencies`,
    };
  }
  if (repo !== packageName.split('/').pop()) {
    return {
      file,
      type: 'repo',
      message: `comment refers to repository "${repo}", expected ${packageName}`,
    };
  }
  if (found !== required.replace(/^[\^~]/, '')) {
    return {
      file,
      type: 'version',
      group: `${packageName}: comment refers to ${found}, package.json requires ${required}`,
      message: `comment refers to ${packageName} ${found}, package.json requires ${required}`,
    };
  }
  return null;
};

const files = walk(path.join(ROOT, BASE))
  .map((file) => path.relative(ROOT, file).split(path.sep).join('/'))
  .filter((file) => SOURCE_FILE.test(file) && !TEST_FILE.test(file))
  .sort();
const problems = files.map(checkFile).filter(Boolean);
const summary = `${problems.length} of ${files.length} customizations to review`;

problems.forEach(({ file, message }) => console.log(`${file}: ${message}`));
console.log(`\n${summary}`);

if (process.env.GITHUB_ACTIONS) {
  // GitHub shows at most 10 warnings per step: outdated versions are grouped,
  // the full list is in the log and in the job summary.
  const groups = {};
  problems.forEach(({ file, group, message }) => {
    if (group) {
      groups[group] = (groups[group] || 0) + 1;
    } else {
      console.log(`::warning file=${file},line=1::${message}`);
    }
  });
  Object.entries(groups).forEach(([group, count]) =>
    console.log(`::warning file=package.json::${group} (${count} files)`),
  );
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = problems.map(
    ({ file, message }) => `| \`${file}\` | ${message} |`,
  );
  fs.appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      '## Customizations check',
      '',
      summary,
      ...(rows.length
        ? ['', '| File | Problem |', '| --- | --- |', ...rows]
        : []),
      '',
    ].join('\n'),
  );
}
