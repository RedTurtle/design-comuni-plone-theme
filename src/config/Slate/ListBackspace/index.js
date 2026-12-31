/*
 * TEMPORARY FIX of @plone/volto-slate: remove it once Volto handles it.
 *
 * In the Slate editors outside the Text block (TextEditorWidget in the blocks
 * of the theme, rich text fields, custom SlateEditor wrappers) Backspace at
 * the start of the first item of a list did nothing: there is nothing before
 * it to delete, and only the Text block has a keyboard handler for lists
 * (`backspaceInList`). The only way to remove the bullet was the toolbar.
 *
 * Here, in that one case (also when the item holds a paragraph, as pasted
 * from Google Docs), Backspace turns the item into a paragraph, like in
 * Word or Google Docs; the items after it stay a list. Every other Backspace,
 * and every Backspace in the Text block, goes to the original
 * `deleteBackward` unchanged.
 *
 * It's an editor extension and not a keyboard handler because some editors
 * (e.g. a bare SlateEditor with no `onKeyDown`) never run keyboard handlers,
 * while every Slate editor gets `config.settings.slate.extensions`.
 * Only `unit === 'character'` (a plain Backspace): `breakList` calls
 * `deleteBackward` with `unit: 'line'` on Enter and must not be affected.
 */
import { Editor, Node, Path, Range, Transforms } from 'slate';
import config from '@plone/volto/registry';

const firstListItemAtCaret = (editor) => {
  const { selection } = editor;
  if (!selection || !Range.isCollapsed(selection)) return null;
  // Something before the caret: the original Backspace already does something.
  if (Editor.before(editor, selection)) return null;
  // The Text block has its own Backspace handling for lists
  // (`backspaceInList`): leave it alone, even when that handler skips a
  // required block.
  const blockProps = editor.getBlockProps?.();
  if (blockProps?.data?.['@type'] === 'slate' && !blockProps.detached) {
    return null;
  }

  const { listTypes, listItemType, defaultBlockType } = config.settings.slate;
  const entry = Editor.above(editor, {
    match: (n) => Editor.isBlock(editor, n),
  });
  if (!entry) return null;
  const [block, path] = entry;
  if (!listTypes.includes(editor.children[path[0]]?.type)) return null;
  // A list item directly inside a list at the top level of the editor.
  if (block.type === listItemType && path.length === 2) {
    return { path, wrapped: false };
  }
  // The same, with its text in a paragraph (`li > p`, as pasted from Google
  // Docs).
  if (
    block.type === defaultBlockType &&
    path.length === 3 &&
    Node.get(editor, Path.parent(path)).type === listItemType
  ) {
    return { path: Path.parent(path), wrapped: true };
  }
  return null;
};

export const withListBackspace = (editor) => {
  const { deleteBackward } = editor;

  editor.deleteBackward = (unit) => {
    const item = unit === 'character' ? firstListItemAtCaret(editor) : null;
    if (!item) {
      deleteBackward(unit);
      return;
    }
    const { path, wrapped } = item;
    Editor.withoutNormalizing(editor, () => {
      if (!wrapped) {
        Transforms.setNodes(
          editor,
          { type: config.settings.slate.defaultBlockType },
          { at: path },
        );
      }
      // Moves it out of the list, before the remaining items.
      Transforms.liftNodes(editor, { at: path });
      // `li > p`: keep the paragraph, drop the list item around it.
      if (wrapped) Transforms.unwrapNodes(editor, { at: [path[0]] });
    });
  };

  return editor;
};

export default function installListBackspaceFix(config) {
  config.settings.slate.extensions = [
    ...(config.settings.slate.extensions || []),
    withListBackspace,
  ];
  return config;
}
