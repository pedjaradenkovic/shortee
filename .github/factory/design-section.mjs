// Writes the section Design of a pull request of the factory: every mockup (an image resource of the memento) that the
// change adds, changes or deletes, as it was before and as it is after, side by side. This is where a person sees the
// new look, and approves it before the code is regenerated (the label factory:approve-design).
//
// The images are the PNG and JPEG files of the memento folder that differ between the two commits (git diff), shown
// from the repository at each commit. It prints nothing when no image changed.
//
// Usage: node design-section.mjs <commit before> <commit after> <memento folder>   (in a clone that has both commits;
//        Markdown on stdout)
// Environment: GITHUB_REPOSITORY, GITHUB_SERVER_URL (default https://github.com).
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const KINDS = { new: 'new', changed: 'changed', deleted: 'deleted' };

const STATUS = { A: 'new', M: 'changed', D: 'deleted' };

// The images in the output of `git diff --name-status --no-renames -- <folder>`, as resources of a top module in that
// folder: { spec, resources: [{ file, kind, image }] }.
export function changedImages(nameStatus, folder) {
  const dir = folder.replace(/\/+$/, '');
  const resources = [];
  for (const line of nameStatus.split('\n')) {
    const [status, file] = line.split('\t');
    if (!file || !STATUS[status[0]] || !/\.(png|jpe?g)$/i.test(file) || !file.startsWith(`${dir}/`)) continue;
    resources.push({ file: file.slice(dir.length + 1), kind: STATUS[status[0]], image: /\.png$/i.test(file) ? 'png' : 'jpeg' });
  }
  return { spec: `${dir}/top.plain`, resources };
}

export function designSection(check, before, after, { repo, server = 'https://github.com' }) {
  const images = (check.resources ?? []).filter((r) => r.image || /\.(png|jpe?g)$/i.test(r.file));
  if (!images.length) return '';
  const dir = path.posix.dirname(check.spec ?? '.');
  const url = (commit, file) => `${server}/${repo}/blob/${commit}/${path.posix.join(dir, file)}?raw=true`;
  const img = (commit, file, alt) => `<img src="${url(commit, file)}" alt="${alt}" width="420">`;
  const lines = [
    `${images.length === 1 ? 'One mockup' : `${images.length} mockups`} of the memento changed. The regenerated app must look like the mockups after the change: its visual tests compare them.`,
    '',
    '| Mockup | Before | After |',
    '|---|---|---|',
  ];
  for (const { file, kind } of [...images].sort((a, b) => a.file.localeCompare(b.file))) {
    const name = path.posix.basename(file).replace(/\.(png|jpe?g)$/i, '');
    const was = kind === 'new' ? '(none)' : img(before, file, `${name} before`);
    const is = kind === 'deleted' ? '(deleted)' : img(after, file, `${name} after`);
    lines.push(`| \`${name}\`<br>${KINDS[kind] ?? kind} | ${was} | ${is} |`);
  }
  return lines.join('\n');
}

if (process.argv[1]?.endsWith('design-section.mjs')) {
  const [before, after, folder] = process.argv.slice(2);
  if (!before || !after || !folder) {
    console.error('usage: design-section.mjs <commit before> <commit after> <memento folder>');
    process.exit(2);
  }
  const diff = execFileSync('git', ['diff', '--name-status', '--no-renames', before, after, '--', folder], { encoding: 'utf8' });
  const text = designSection(changedImages(diff, folder), before, after, {
    repo: process.env.GITHUB_REPOSITORY,
    server: process.env.GITHUB_SERVER_URL || 'https://github.com',
  });
  if (text) console.log(text);
}
