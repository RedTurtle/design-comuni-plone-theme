import { createEditor, Editor, Transforms } from 'slate';
import config from '@plone/volto/registry';
import { withListBackspace } from './index';

const p = (text) => ({ type: 'p', children: [{ text }] });
const li = (text) => ({ type: 'li', children: [{ text }] });
const ul = (...children) => ({ type: 'ul', children });
const ol = (...children) => ({ type: 'ol', children });

const makeEditor = (children) => {
  const editor = withListBackspace(createEditor());
  editor.children = children;
  return editor;
};

// What Slate does on a plain Backspace key press.
const backspaceAt = (editor, path, offset = 0) => {
  Transforms.select(editor, { path, offset });
  Editor.deleteBackward(editor);
};

describe('Backspace at the start of the first list item', () => {
  beforeAll(() => {
    config.settings.slate = {
      ...(config.settings.slate || {}),
      listTypes: ['ul', 'ol'],
      listItemType: 'li',
      defaultBlockType: 'p',
    };
  });

  it('turns an empty only item into a paragraph', () => {
    const editor = makeEditor([ul(li(''))]);
    backspaceAt(editor, [0, 0, 0]);
    expect(editor.children).toEqual([p('')]);
    expect(editor.selection.anchor).toEqual({ path: [0, 0], offset: 0 });
  });

  it('works in a detached Text block and in widgets', () => {
    [
      { data: { '@type': 'slate' }, detached: true },
      { data: { '@type': 'iconBlocks' } },
    ].forEach((props) => {
      const editor = makeEditor([ul(li('Uno'))]);
      editor.getBlockProps = () => props;
      backspaceAt(editor, [0, 0, 0]);
      expect(editor.children).toEqual([p('Uno')]);
    });
  });

  it('turns an item with text into a paragraph', () => {
    const editor = makeEditor([ul(li('Uno'))]);
    backspaceAt(editor, [0, 0, 0]);
    expect(editor.children).toEqual([p('Uno')]);
  });

  it('keeps the items after it in the list', () => {
    const editor = makeEditor([ul(li('Uno'), li('Due')), p('Fine')]);
    backspaceAt(editor, [0, 0, 0]);
    expect(editor.children).toEqual([p('Uno'), ul(li('Due')), p('Fine')]);
  });

  it('works on a numbered list too', () => {
    const editor = makeEditor([ol(li('Uno'), li('Due'))]);
    backspaceAt(editor, [0, 0, 0]);
    expect(editor.children).toEqual([p('Uno'), ol(li('Due'))]);
  });

  describe('list items holding a paragraph (pasted from Google Docs)', () => {
    const item = (text) => ({ type: 'li', children: [p(text)] });

    it('turns the only item into a paragraph', () => {
      const editor = makeEditor([ul(item('Uno'))]);
      backspaceAt(editor, [0, 0, 0, 0]);
      expect(editor.children).toEqual([p('Uno')]);
      expect(editor.selection.anchor).toEqual({ path: [0, 0], offset: 0 });
    });

    it('keeps the items after it in the list', () => {
      const editor = makeEditor([ul(item('Uno'), item('Due')), p('Fine')]);
      backspaceAt(editor, [0, 0, 0, 0]);
      expect(editor.children).toEqual([p('Uno'), ul(item('Due')), p('Fine')]);
    });

    it('works on a numbered list too', () => {
      const editor = makeEditor([ol(item('Uno'), item('Due'))]);
      backspaceAt(editor, [0, 0, 0, 0]);
      expect(editor.children).toEqual([p('Uno'), ol(item('Due'))]);
    });
  });

  describe('leaves every other Backspace as it was', () => {
    const cases = {
      'caret inside the text': [[ul(li('Uno'))], [0, 0, 0], 2],
      'second item': [[ul(li('Uno'), li('Due'))], [0, 1, 0], 0],
      'paragraph before the list': [[p('Prima'), ul(li('Uno'))], [1, 0, 0], 0],
      'caret in a paragraph': [[p('Uno'), p('Due')], [1, 0], 0],
      'empty paragraph alone': [[p('')], [0, 0], 0],
      'pasted list, second item': [
        [
          ul(
            { type: 'li', children: [p('Uno')] },
            { type: 'li', children: [p('Due')] },
          ),
        ],
        [0, 1, 0, 0],
        0,
      ],
      'pasted list, caret inside the text': [
        [ul({ type: 'li', children: [p('Uno')] })],
        [0, 0, 0, 0],
        2,
      ],
      'heading inside a list item': [
        [
          ul({
            type: 'li',
            children: [{ type: 'h2', children: [{ text: 'Uno' }] }],
          }),
        ],
        [0, 0, 0, 0],
        0,
      ],
    };
    Object.entries(cases).forEach(([name, [value, path, offset]]) => {
      it(name, () => {
        const fixed = makeEditor(JSON.parse(JSON.stringify(value)));
        const plain = createEditor();
        plain.children = JSON.parse(JSON.stringify(value));
        backspaceAt(fixed, path, offset);
        backspaceAt(plain, path, offset);
        expect(fixed.children).toEqual(plain.children);
        expect(fixed.selection).toEqual(plain.selection);
      });
    });

    it('the Text block, which has its own Backspace handling', () => {
      const editor = makeEditor([ul(li('Uno'))]);
      editor.getBlockProps = () => ({
        data: { '@type': 'slate', required: true },
      });
      backspaceAt(editor, [0, 0, 0]);
      expect(editor.children).toEqual([ul(li('Uno'))]);
    });

    it('a "line" delete, as used by Enter on an empty item', () => {
      const editor = makeEditor([ul(li(''))]);
      Transforms.select(editor, { path: [0, 0, 0], offset: 0 });
      Editor.deleteBackward(editor, { unit: 'line' });
      expect(editor.children).toEqual([ul(li(''))]);
    });
  });
});
