import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import DiffField from './DiffField';

jest.mock('react-redux', () => ({
  useSelector: (selector) => selector({ intl: { locale: 'it' } }),
}));
jest.mock('@plone/volto/helpers/Loadable/Loadable', () => ({
  injectLazyLibs: () => (Component) => (props) =>
    jest.requireActual('react').createElement(Component, {
      ...props,
      htmlDiffLib: jest.requireActual('htmldiff-js'),
    }),
}));
jest.mock('design-comuni-plone-theme/helpers', () => ({
  blockIsNotEmptyPlaceholder: () => true,
  SSRRenderHtml: (history, store, content) =>
    content.blocks_layout.items
      .map((id) => `<p>${content.blocks[id].text}</p>`)
      .join(''),
}));

const blocks = { a: { text: 'primo' }, b: { text: 'secondo' } };
const content = (...items) => ({ blocks, blocks_layout: { items } });

const renderDiff = (contentOne, contentTwo) =>
  render(
    <DiffField
      one={contentOne.blocks}
      two={contentTwo.blocks}
      contentOne={contentOne}
      contentTwo={contentTwo}
      field="blocks"
      schema={{ widget: 'json', type: 'dict', title: 'Blocks' }}
      view="unified"
      store={{}}
      history={{}}
    />,
  );

describe('DiffField', () => {
  it('shows the difference when blocks are only moved', () => {
    const { container } = renderDiff(content('a', 'b'), content('b', 'a'));
    expect(screen.getByTestId('DiffField')).toBeInTheDocument();
    expect(container.querySelector('ins')).toBeInTheDocument();
    expect(container.querySelector('del')).toBeInTheDocument();
  });

  it('shows nothing when blocks and their order are unchanged', () => {
    renderDiff(content('a', 'b'), content('a', 'b'));
    expect(screen.queryByTestId('DiffField')).not.toBeInTheDocument();
  });
});
