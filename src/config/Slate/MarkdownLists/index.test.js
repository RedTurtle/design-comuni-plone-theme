import { createEditor, Transforms } from 'slate';
import config from '@plone/volto/registry';
import { withAutoformat } from '@plone/volto-slate/editor/plugins/Markdown/extensions';
import { autoformatRules } from '@plone/volto-slate/editor/plugins/Markdown/constants';
import { fixMarkdownListRules } from './index';

const p = (text) => ({ type: 'p', children: [{ text }] });
const li = (text) => ({ type: 'li', children: [{ text }] });

const makeEditor = (children) => {
  const editor = withAutoformat({ rules: autoformatRules })(createEditor());
  editor.children = children;
  return editor;
};

// Puts the caret at `path` (offset 0), then types `markup` followed by the
// space that triggers the autoformat.
const typeMarkupAt = (editor, path, markup) => {
  Transforms.select(editor, { path, offset: 0 });
  editor.insertText(markup);
  editor.insertText(' ');
};

describe('Markdown list shortcuts (fix of volto-slate toggleList)', () => {
  beforeAll(() => {
    config.settings.slate = {
      ...(config.settings.slate || {}),
      listTypes: ['ul', 'ol'],
      listItemType: 'li',
      defaultBlockType: 'p',
    };
    fixMarkdownListRules();
  });

  it('turns a single paragraph into a bulleted list', () => {
    const editor = makeEditor([p('A')]);
    typeMarkupAt(editor, [0, 0], '-');
    expect(editor.children).toEqual([{ type: 'ul', children: [li('A')] }]);
  });

  it('only turns the current paragraph into a list item', () => {
    const editor = makeEditor([p('A'), p('B'), p('C')]);
    typeMarkupAt(editor, [0, 0], '-');
    expect(editor.children).toEqual([
      { type: 'ul', children: [li('A')] },
      p('B'),
      p('C'),
    ]);
  });

  it('works on a paragraph in the middle, with every list markup', () => {
    [
      ['*', 'ul'],
      ['-', 'ul'],
      ['+', 'ul'],
      ['1.', 'ol'],
      ['1)', 'ol'],
    ].forEach(([markup, type]) => {
      const editor = makeEditor([p('A'), p('B'), p('C')]);
      typeMarkupAt(editor, [1, 0], markup);
      expect(editor.children).toEqual([
        p('A'),
        { type, children: [li('B')] },
        p('C'),
      ]);
    });
  });

  it('switches the list type of the current list item', () => {
    const editor = makeEditor([
      { type: 'ul', children: [li('A'), li('B')] },
      p('C'),
    ]);
    typeMarkupAt(editor, [0, 1, 0], '1.');
    expect(editor.children).toEqual([
      { type: 'ul', children: [li('A')] },
      { type: 'ol', children: [li('B')] },
      p('C'),
    ]);
  });

  it('turns a list item of the same type back into a paragraph', () => {
    const editor = makeEditor([
      { type: 'ul', children: [li('A'), li('B')] },
      p('C'),
    ]);
    typeMarkupAt(editor, [0, 0, 0], '-');
    expect(editor.children).toEqual([
      p('A'),
      { type: 'ul', children: [li('B')] },
      p('C'),
    ]);
  });

  it('leaves the text alone when the markup is not at the block start', () => {
    const editor = makeEditor([p('A'), p('B')]);
    Transforms.select(editor, { path: [0, 0], offset: 1 });
    editor.insertText('-');
    editor.insertText(' ');
    expect(editor.children).toEqual([p('A- '), p('B')]);
  });
});
