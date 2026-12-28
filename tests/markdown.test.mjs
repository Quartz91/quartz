import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../js/modules/markdown.js';
import { highlight } from '../js/modules/highlighter.js';

test('Markdown 标题、强调、行内代码与链接', () => {
  const html = renderMarkdown([
    '# 标题',
    '',
    '**粗体**、*斜体*、~~删除线~~ 和 `code`。',
    '',
    '[DeepSeek](https://www.deepseek.com/) 与 [站内](#code)'
  ].join('\n'));

  assert.match(html, /<h1>标题<\/h1>/);
  assert.match(html, /<strong>粗体<\/strong>/);
  assert.match(html, /<em>斜体<\/em>/);
  assert.match(html, /<del>删除线<\/del>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /href="https:\/\/www\.deepseek\.com\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /href="#code"/);
});

test('Markdown 转义原始 HTML 并过滤危险链接', () => {
  const html = renderMarkdown([
    '<img src=x onerror=alert(1)>',
    '',
    '[危险](javascript:alert)',
    '',
    '[另一个危险链接](javascript:alert(1))'
  ].join('\n'));

  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('href="javascript:'));
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /危险/);
});

test('Markdown 支持带括号的链接与链接内图片', () => {
  const html = renderMarkdown([
    '[Wiki](https://en.wikipedia.org/wiki/JavaScript_(programming_language))',
    '',
    '[![图标](https://example.com/icon.png)](https://www.deepseek.com/)'
  ].join('\n'));

  assert.match(html, /href="https:\/\/en\.wikipedia\.org\/wiki\/JavaScript_\(programming_language\)"/);
  assert.match(html, /<a href="https:\/\/www\.deepseek\.com\/"[^>]*><img src="https:\/\/example\.com\/icon\.png"/);
});

test('Markdown 代码块会使用语法高亮并保持转义', () => {
  const html = renderMarkdown([
    '```javascript',
    "const x = '<script>'; // 注释",
    '```'
  ].join('\n'));

  assert.match(html, /md-code-head">JavaScript/);
  assert.match(html, /tok-keyword">const/);
  assert.match(html, /tok-comment">\/\/ 注释/);
  assert.match(html, /&lt;script&gt;/);
});

test('Markdown 列表支持嵌套、任务清单与有序起始值', () => {
  const html = renderMarkdown([
    '- [x] 完成',
    '  - 子项',
    '- [ ] 未完成',
    '',
    '3. 第三项',
    '4. 第四项'
  ].join('\n'));

  assert.match(html, /<ul>/);
  assert.match(html, /<ul><li>子项<\/li><\/ul>/);
  assert.equal((html.match(/task-checkbox/g) ?? []).length, 2);
  assert.match(html, /<ol start="3">/);
  assert.match(html, /<li>第四项<\/li>/);
});

test('Markdown 表格支持对齐', () => {
  const html = renderMarkdown([
    '| 名称 | 值 |',
    '| --- | :---: |',
    '| A | 1 |'
  ].join('\n'));

  assert.match(html, /class="md-table-wrap"/);
  assert.match(html, /<th style="text-align:center">值<\/th>/);
  assert.match(html, /<td style="text-align:center">1<\/td>/);
});

test('Markdown 支持 Setext 标题', () => {
  const html = renderMarkdown('旧式标题\n===\n\n副标题\n---');
  assert.match(html, /<h1>旧式标题<\/h1>/);
  assert.match(html, /<h2>副标题<\/h2>/);
});

test('语法高亮器转义代码内容', () => {
  const js = highlight("const x = '<script>';", 'javascript');
  assert.match(js, /tok-keyword">const/);
  assert.match(js, /&lt;script&gt;/);

  const unknown = highlight('<div>', 'unknown-language');
  assert.equal(unknown, '&lt;div&gt;');
});
