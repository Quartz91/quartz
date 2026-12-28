/* =========================================================
   Markdown 渲染器
   - 零依赖，浏览器与 Node 都可以直接运行
   - 支持标题、段落、强调、代码、引用、列表、任务清单、
     表格、分割线与链接/图片
   - 原始 HTML 会作为文本转义；链接协议会做安全过滤
   ========================================================= */
import { escapeHtml, getLanguageLabel, highlight, normalizeLanguage } from './highlighter.js';

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const ATX_RE = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
const HR_RE = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const LIST_RE = /^([ \t]*)([-*+]|\d+[.)])(?:[ \t]+(.*))?$/;
const BLOCKQUOTE_RE = /^ {0,3}> ?/;

const TOKEN_START = '\uE000';
const TOKEN_END = '\uE001';
let inlineSequence = 0;

function isBlank(line) {
  return /^[ \t]*$/.test(line);
}

function isSetextUnderline(line) {
  return /^ {0,3}(?:=+|-+)[ \t]*$/.test(line);
}

function indentWidth(line) {
  const leading = /^[ \t]*/.exec(line)?.[0] ?? '';
  return leading.replace(/\t/g, '    ').length;
}

function stripIndent(line, width) {
  let index = 0;
  let removed = 0;

  while (index < line.length && removed < width) {
    if (line[index] === ' ') {
      removed += 1;
      index += 1;
    } else if (line[index] === '\t') {
      removed += 4;
      index += 1;
    } else {
      break;
    }
  }

  return line.slice(index);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchListItem(line) {
  const match = LIST_RE.exec(line);
  if (!match) return null;

  const marker = match[2];
  const ordered = /\d/.test(marker);

  return {
    indent: match[1].replace(/\t/g, '    ').length,
    ordered,
    number: ordered ? Number.parseInt(marker, 10) : null,
    text: match[3] ?? ''
  };
}

function isTableSeparator(line) {
  if (!line || !line.includes('-') || !line.includes('|')) return false;
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isTableStart(lines, index) {
  if (index + 1 >= lines.length) return false;
  const header = lines[index];
  const separator = lines[index + 1];

  if (!header.includes('|') || !isTableSeparator(separator)) return false;
  return splitTableRow(header).length === splitTableRow(separator).length;
}

function startsBlock(lines, index) {
  const line = lines[index];
  if (line === undefined) return false;

  if (FENCE_RE.test(line) || ATX_RE.test(line) || HR_RE.test(line)) return true;
  if (BLOCKQUOTE_RE.test(line)) return true;

  const item = matchListItem(line);
  if (item && item.indent <= 3) return true;

  return isTableStart(lines, index);
}

function splitTableRow(line) {
  let row = line.trim();

  if (row.startsWith('|')) row = row.slice(1);
  if (row.endsWith('|') && !row.endsWith('\\|')) row = row.slice(0, -1);

  const cells = [];
  let current = '';

  for (let index = 0; index < row.length; index += 1) {
    const character = row[index];

    if (character === '\\' && row[index + 1] === '|') {
      current += '|';
      index += 1;
      continue;
    }

    if (character === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += character;
  }

  cells.push(current.trim());
  return cells;
}

function sanitizeUrl(rawUrl, { image = false } = {}) {
  let url = String(rawUrl ?? '').trim();

  if (url.startsWith('<') && url.endsWith('>')) {
    url = url.slice(1, -1).trim();
  }

  const compact = url.replace(/[\u0000-\u001F\u007F\s]+/g, '');
  if (!compact) return null;

  if (/^(?:javascript|vbscript|data):/i.test(compact)) return null;

  if (image) {
    if (/^(?:https?:)?\/\//i.test(compact)) return compact;
    if (/^[a-z][a-z0-9+.-]*:/i.test(compact)) return null;
    return compact;
  }

  if (/^(?:https?:|mailto:|tel:)/i.test(compact)) return compact;
  if (/^[a-z][a-z0-9+.-]*:/i.test(compact)) return null;
  return compact;
}

function isExternalUrl(url) {
  return /^(?:https?:)?\/\//i.test(url);
}

function restoreTokens(text, kind, store, sequence) {
  if (!store.length) return text;

  const pattern = new RegExp(`${TOKEN_START}${sequence}:${kind}:(\\d+)${TOKEN_END}`, 'g');
  let result = text;
  let guard = 0;

  do {
    const previous = result;
    result = result.replace(pattern, (_, index) => store[Number(index)] ?? '');
    guard += 1;
    if (result === previous) break;
  } while (guard < 12);

  return result;
}

function renderInline(source, options = {}) {
  const { allowLinks = true } = options;
  const sequence = ++inlineSequence;
  const codeStore = [];
  const literalStore = [];
  const linkStore = [];

  const token = (kind, store, html) => {
    const index = store.push(html) - 1;
    return `${TOKEN_START}${sequence}:${kind}:${index}${TOKEN_END}`;
  };

  let working = String(source ?? '');

  // 1. 行内代码优先，避免代码中的星号、方括号被继续解析。
  working = working.replace(/(`+)([\s\S]*?)\1/g, (_, _ticks, body) => {
    let value = body.replace(/\n/g, ' ');
    if (/^ .* $/.test(value) && !/^ +$/.test(value)) {
      value = value.slice(1, -1);
    }
    return token('c', codeStore, `<code>${escapeHtml(value)}</code>`);
  });

  // 2. 反斜杠转义在链接与强调解析之前占位。
  working = working.replace(/\\([\\`*_{}\[\]()#+\-.!~>|])/g, (_, character) => {
    return token('l', literalStore, escapeHtml(character));
  });

  if (allowLinks) {
    // 3. 图片先于链接处理，支持图片嵌套在链接文字中。
    working = working.replace(
      /!\[([^\]]*)\]\(\s*((?:[^()\s]|\([^()\s]*\))+)(?:\s+["']([^"']*)["'])?\s*\)/g,
      (_, alt, url, title) => {
        const safeUrl = sanitizeUrl(url, { image: true });
        if (!safeUrl) return token('k', linkStore, escapeHtml(alt));

        const cleanAlt = alt
          .replace(new RegExp(`${TOKEN_START}[^${TOKEN_END}]*${TOKEN_END}`, 'g'), '')
          .replace(/[*_~`]/g, '');
        const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
        const html = `<img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(cleanAlt)}"${titleAttribute} loading="lazy">`;
        return token('k', linkStore, html);
      }
    );

    // 4. 链接文字递归渲染，同时禁止链接里再嵌套链接。
    working = working.replace(
      /\[([^\]]+)\]\(\s*((?:[^()\s]|\([^()\s]*\))+)(?:\s+["']([^"']*)["'])?\s*\)/g,
      (_, label, url, title) => {
        const labelHtml = renderInline(label, { allowLinks: false });
        const safeUrl = sanitizeUrl(url);
        if (!safeUrl) return token('k', linkStore, labelHtml);

        const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
        const externalAttributes = isExternalUrl(safeUrl)
          ? ' target="_blank" rel="noopener noreferrer"'
          : '';
        const html = `<a href="${escapeHtml(safeUrl)}"${titleAttribute}${externalAttributes}>${labelHtml}</a>`;
        return token('k', linkStore, html);
      }
    );
  }

  // 5. 转义剩余的原始 HTML，保证不会把用户输入当作标签执行。
  working = escapeHtml(working);

  // 6. 硬换行：行尾两个空格或反斜杠。
  working = working.replace(/ {2,}\n/g, '<br>\n').replace(/\\\n/g, '<br>\n');

  // 7. 强调、删除线与组合强调。
  working = working
    .replace(/~~([\s\S]+?)~~/g, '<del>$1</del>')
    .replace(/\*\*\*([\s\S]+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/___([\s\S]+?)___/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__([\s\S]+?)__/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
    .replace(/(^|[^\w])_([^_\n]+?)_(?!\w)/g, '$1<em>$2</em>');

  // 8. 还原占位符。链接可能包含图片/代码占位符，所以多次展开。
  working = restoreTokens(working, 'k', linkStore, sequence);
  working = restoreTokens(working, 'c', codeStore, sequence);
  working = restoreTokens(working, 'l', literalStore, sequence);

  return working;
}

function parseFence(lines, start, match) {
  const fence = match[1];
  const marker = fence[0];
  const info = match[2].trim();
  const language = normalizeLanguage(info.split(/\s+/)[0] ?? '');
  const closingPattern = new RegExp(`^ {0,3}${escapeRegExp(marker)}{${fence.length},}[ \\t]*$`);
  const codeLines = [];
  let index = start + 1;

  while (index < lines.length && !closingPattern.test(lines[index])) {
    codeLines.push(lines[index]);
    index += 1;
  }

  if (index < lines.length) index += 1;

  const code = codeLines.join('\n');
  const label = getLanguageLabel(language);
  const className = language === 'text' ? '' : ` class="language-${escapeHtml(language)}"`;

  return {
    html: `<div class="md-code"><div class="md-code-head">${escapeHtml(label)}</div><pre><code${className}>${highlight(code, language)}</code></pre></div>`,
    next: index
  };
}

function parseBlockquote(lines, start) {
  const content = [];
  let index = start;

  while (index < lines.length) {
    const line = lines[index];

    if (BLOCKQUOTE_RE.test(line)) {
      content.push(line.replace(BLOCKQUOTE_RE, ''));
      index += 1;
      continue;
    }

    if (isBlank(line) && index + 1 < lines.length && BLOCKQUOTE_RE.test(lines[index + 1])) {
      content.push('');
      index += 1;
      continue;
    }

    break;
  }

  return {
    html: `<blockquote>${parseBlocks(content)}</blockquote>`,
    next: index
  };
}

function cellAlignment(cell) {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return null;
}

function alignmentAttribute(alignment) {
  return alignment ? ` style="text-align:${alignment}"` : '';
}

function parseTable(lines, start) {
  const headerCells = splitTableRow(lines[start]);
  const delimiterCells = splitTableRow(lines[start + 1]);
  const alignments = delimiterCells.map(cellAlignment);
  const bodyRows = [];
  let index = start + 2;

  while (index < lines.length) {
    const line = lines[index];
    if (isBlank(line) || !line.includes('|')) break;
    if (startsBlock(lines, index) && !line.trim().startsWith('|')) break;
    bodyRows.push(splitTableRow(line));
    index += 1;
  }

  const head = headerCells
    .map((cell, column) => `<th${alignmentAttribute(alignments[column])}>${renderInline(cell)}</th>`)
    .join('');

  const body = bodyRows
    .map((cells) => {
      const row = headerCells
        .map((_, column) => {
          const cell = cells[column] ?? '';
          return `<td${alignmentAttribute(alignments[column])}>${renderInline(cell)}</td>`;
        })
        .join('');
      return `<tr>${row}</tr>`;
    })
    .join('');

  return {
    html: `<div class="md-table-wrap"><table><thead><tr>${head}</tr></thead>${body ? `<tbody>${body}</tbody>` : ''}</table></div>`,
    next: index
  };
}

function unwrapSingleParagraph(html) {
  if (!html.startsWith('<p>') || !html.endsWith('</p>')) return html;
  const inner = html.slice(3, -4);
  return inner.includes('</p>') ? html : inner;
}

function parseList(lines, start, baseIndent) {
  const first = matchListItem(lines[start]);
  const ordered = first.ordered;
  const tag = ordered ? 'ol' : 'ul';
  const items = [];
  let index = start;

  while (index < lines.length) {
    if (isBlank(lines[index])) {
      let next = index;
      while (next < lines.length && isBlank(lines[next])) next += 1;

      const nextItem = next < lines.length ? matchListItem(lines[next]) : null;
      if (nextItem && nextItem.indent === baseIndent && nextItem.ordered === ordered) {
        index = next;
        continue;
      }
      break;
    }

    const item = matchListItem(lines[index]);
    if (!item || item.indent !== baseIndent || item.ordered !== ordered) break;

    const contentLines = [item.text];
    index += 1;

    while (index < lines.length) {
      const line = lines[index];

      if (isBlank(line)) {
        let next = index;
        while (next < lines.length && isBlank(lines[next])) next += 1;

        if (next >= lines.length) {
          index = next;
          break;
        }

        const nextItem = matchListItem(lines[next]);
        if (nextItem && nextItem.indent === baseIndent && nextItem.ordered === ordered) {
          index = next;
          break;
        }

        if (indentWidth(lines[next]) > baseIndent) {
          contentLines.push('');
          index = next;
          continue;
        }

        break;
      }

      const nextItem = matchListItem(line);
      if (nextItem) {
        if (nextItem.indent > baseIndent) break;
        break;
      }

      if (indentWidth(line) > baseIndent) {
        contentLines.push(stripIndent(line, baseIndent + 2));
        index += 1;
        continue;
      }

      if (startsBlock(lines, index)) break;
      contentLines.push(line.trim());
      index += 1;
    }

    const nestedHtml = [];

    while (index < lines.length) {
      let next = index;
      while (next < lines.length && isBlank(lines[next])) next += 1;

      const nextItem = next < lines.length ? matchListItem(lines[next]) : null;
      if (!nextItem || nextItem.indent <= baseIndent) break;

      index = next;
      const nested = parseList(lines, index, nextItem.indent);
      nestedHtml.push(nested.html);
      index = nested.next;
    }

    let task = null;
    const taskMatch = /^\[([ xX])\][ \t]+/.exec(contentLines[0] ?? '');
    if (taskMatch) {
      task = taskMatch[1].toLowerCase() === 'x';
      contentLines[0] = contentLines[0].slice(taskMatch[0].length);
    }

    let contentHtml = unwrapSingleParagraph(parseBlocks(contentLines));

    if (task !== null) {
      const checkbox = `<input type="checkbox" class="task-checkbox" disabled${task ? ' checked' : ''} aria-label="${task ? '已完成' : '未完成'}"> `;
      contentHtml = contentHtml.startsWith('<p>')
        ? `<p>${checkbox}${contentHtml.slice(3)}`
        : `${checkbox}${contentHtml}`;
    }

    items.push({
      task,
      html: `<li${task !== null ? ' class="task-list-item"' : ''}>${contentHtml}${nestedHtml.length ? `\n${nestedHtml.join('\n')}` : ''}</li>`
    });
  }

  const startAttribute = ordered && Number.isFinite(first.number) && first.number !== 1
    ? ` start="${first.number}"`
    : '';

  return {
    html: `<${tag}${startAttribute}>${items.map((item) => item.html).join('\n')}</${tag}>`,
    next: index
  };
}

function parseBlocks(lines) {
  const output = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (isBlank(line)) {
      index += 1;
      continue;
    }

    const fence = FENCE_RE.exec(line);
    if (fence) {
      const result = parseFence(lines, index, fence);
      output.push(result.html);
      index = result.next;
      continue;
    }

    if (
      index + 1 < lines.length &&
      !startsBlock(lines, index) &&
      isSetextUnderline(lines[index + 1])
    ) {
      const level = lines[index + 1].trim().startsWith('=') ? 1 : 2;
      output.push(`<h${level}>${renderInline(line.trim())}</h${level}>`);
      index += 2;
      continue;
    }

    const heading = ATX_RE.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = (heading[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '');
      output.push(`<h${level}>${renderInline(text)}</h${level}>`);
      index += 1;
      continue;
    }

    if (HR_RE.test(line)) {
      output.push('<hr>');
      index += 1;
      continue;
    }

    if (BLOCKQUOTE_RE.test(line)) {
      const quote = parseBlockquote(lines, index);
      output.push(quote.html);
      index = quote.next;
      continue;
    }

    if (isTableStart(lines, index)) {
      const table = parseTable(lines, index);
      output.push(table.html);
      index = table.next;
      continue;
    }

    const listItem = matchListItem(line);
    if (listItem && listItem.indent <= 3) {
      const list = parseList(lines, index, listItem.indent);
      output.push(list.html);
      index = list.next;
      continue;
    }

    const paragraphLines = [];
    while (index < lines.length) {
      if (isBlank(lines[index])) break;
      if (index > 0 && startsBlock(lines, index)) break;
      paragraphLines.push(lines[index]);
      index += 1;
    }

    if (paragraphLines.length) {
      output.push(`<p>${renderInline(paragraphLines.join('\n'))}</p>`);
    } else {
      // 理论上不会走到这里；保留一次推进，避免异常输入造成死循环。
      index += 1;
    }
  }

  return output.join('\n');
}

export function renderMarkdown(source) {
  const normalized = String(source ?? '').replace(/\r\n?/g, '\n');
  return parseBlocks(normalized.split('\n'));
}
