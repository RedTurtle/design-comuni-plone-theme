/*
 * TEMPORARY FIX of @plone/volto-slate: remove it once Volto ships the
 * upstream fix (see the "Upstream" note below).
 *
 * The markdown list shortcuts of volto-slate ("- ", "* ", "+ ", "1. ", "1) ")
 * call `toggleList` of the Markdown plugin, which selects only the first
 * node of the editor and merges the text of ALL the nodes into it
 * (`convertAllToParagraph`). That works in a Text block, which holds one
 * paragraph, but in an editor with several paragraphs (TextEditorWidget in
 * the blocks of the theme, rich text fields, custom SlateEditor wrappers)
 * typing "- " merged every line into one list item and left the old lines
 * below it as duplicates.
 *
 * Here the list rules call `toggleBlock` instead, the same function the list
 * buttons of the toolbar use, so only the blocks in the selection change,
 * like in Word or Google Docs: a paragraph becomes a list item, a list item
 * of the other type switches type, a list item of the same type goes back
 * to a paragraph.
 *
 * Why not a file in src/customizations: volto-slate imports the rules with a
 * relative path (`./constants`), which a customization cannot shadow. The
 * `withAutoformat` extension keeps a reference to the exported
 * `autoformatRules` array, so changing the `format` of its list rules in
 * place is enough.
 *
 * Upstream: plone/volto, packages/volto-slate/src/editor/plugins/Markdown/constants.js
 * (issue and PR to be opened; update this note with their links).
 */
import { autoformatRules } from '@plone/volto-slate/editor/plugins/Markdown/constants';
import { toggleBlock } from '@plone/volto-slate/utils/blocks';
import { LI } from '@plone/volto-slate/constants';

const listTypeOfRule = (rule) => {
  if (rule.type !== LI) return null;
  const markups = [].concat(rule.markup);
  if (markups.includes('-')) return 'ul';
  if (markups.includes('1.')) return 'ol';
  return null;
};

export const fixMarkdownListRules = (rules = autoformatRules) => {
  rules.forEach((rule) => {
    const listType = listTypeOfRule(rule);
    if (listType) {
      rule.format = (editor) => toggleBlock(editor, listType);
    }
  });
  return rules;
};

export default function installMarkdownListsFix(config) {
  fixMarkdownListRules();
  return config;
}
