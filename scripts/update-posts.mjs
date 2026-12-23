// 공개 블로그 목록에서 최신 글을 읽어 README 의 posts:start ~ posts:end 사이를 다시 씁니다.
import { readFile, writeFile } from 'node:fs/promises';

const BLOG = process.env.BLOG_URL ?? 'https://sw0512.github.io/blog/';
const COUNT = 3;
const BLOCK = /(<!-- posts:start -->\n)[\s\S]*?(<!-- posts:end -->)/;

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) =>
  s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, hex, dec, name) =>
    name ? entities[name.toLowerCase()] : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)),
  );
const escapeMd = (s) => s.replace(/[\\`*_[\]<>]/g, '\\$&');

const res = await fetch(BLOG, { signal: AbortSignal.timeout(30_000) });
if (!res.ok) throw new Error(`블로그를 읽지 못했습니다: HTTP ${res.status}`);
const html = await res.text();

const posts = [];
for (const [, attrs, inner] of html.matchAll(/<a\b([^>]*\bclass="post-row"[^>]*)>([\s\S]*?)<\/a>/g)) {
  const path = attrs.match(/\bhref="(\/blog\/[\w-]+\/)"/)?.[1];
  const title = inner.match(/<b\b[^>]*>([\s\S]*?)<\/b>/)?.[1];
  const date = inner.match(/<time\b[^>]*>\s*(\d{4}\.\d{2}\.\d{2})\s*<\/time>/)?.[1];
  if (path && title && date) posts.push({ url: new URL(path, BLOG).href, title: decode(title).trim(), date });
  if (posts.length === COUNT) break;
}
// 블로그가 비었거나 구조가 바뀌었으면 기존 목록을 지우지 않고 멈춥니다.
if (posts.length < COUNT) throw new Error(`글을 ${COUNT}편 찾지 못했습니다 (찾은 글: ${posts.length}편)`);

const readme = await readFile('README.md', 'utf8');
if (!BLOCK.test(readme)) throw new Error('README.md 에 posts:start / posts:end 표시가 없습니다');
const list = posts.map((p) => `- [${escapeMd(p.title)}](${p.url}) <sub>${p.date}</sub>\n`).join('');
const next = readme.replace(BLOCK, (_, start, end) => start + list + end);

if (next === readme) {
  console.log('바뀐 글이 없습니다.');
} else {
  await writeFile('README.md', next);
  console.log(`최근 글을 갱신했습니다.\n${list}`);
}
