/**
 * @file Demo for cork-app-modal on cork-theme's docs site (see corkTheme.demos in package.json).
 * The modal is opened through CorkModalModel, so the demo's buttons call show() with a few examples.
 * Each modal also shows the show() call that opened it (with the cancel button written out). The code is written out next to its
 * options, since the deployed docs site is minified, and the functions' own source wouldn't read well, so keep the two in step.
 */
import { html } from 'lit';
import '@ucd-lib/cork-app-utils/elements/cork-app-modal';
import { CorkModalModel, EventBus } from '@ucd-lib/cork-app-utils';

// logs the buttons' actions, as an app element's _onAppModalAction would get them
EventBus.on(CorkModalModel.events.APP_MODAL_ACTION, e => console.log('app-modal-action', e.action.value, e.data));

const cancel = { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' };

// The code block looks like cork-theme's markdown code blocks (ucdlib-sass/_code-highlight.scss), which are scoped to cork-markdown,
// so the demo styles it inline

/**
 * @description Opens the modal with the given options, and shows the code that opens it under the content.
 * @param {String} code - The show() call, as an app would write it.
 * @param {Object} opts - The options for CorkModalModel.show(). Its content is shown first, then the code.
 */
function showWithCode(code, opts) {
  CorkModalModel.show({
    ...opts,
    content: () => html`
      ${opts.content()}
      <p><strong>Opened with:</strong></p>
      <pre style="margin: 0; padding: 1rem; overflow: auto; background-color: var(--black-10, #e5e5e5); font-size: .875rem; line-height: 1.5;"><code style="padding: 0; background: none; font-size: inherit; white-space: pre;">${code}</code></pre>
    `
  });
}

export const actions = [
  {
    label: 'Simple',
    run: () => showWithCode(`CorkModalModel.show({
  title: 'Right Ho, Jeeves',
  content: () => html\`<p>P. G. Wodehouse, 1934. Bertie Wooster tries his hand at solving his friends' romantic problems.</p>\`
});`, {
      title: 'Right Ho, Jeeves',
      content: () => html`<p>P. G. Wodehouse, 1934. Bertie Wooster tries his hand at solving his friends' romantic problems.</p>`
    })
  },
  {
    label: 'Colored buttons',
    run: () => showWithCode(`CorkModalModel.show({
  title: 'Delete this book?',
  content: () => html\`<p>Right Ho, Jeeves will be removed from your list. This can't be undone.</p>\`,
  actions: [
    { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
    // a red delete button, from the double-decker category brand
    { text: 'Delete', value: 'delete-book', color: 'double-decker' }
  ],
  data: { id: 'right-ho-jeeves' }
});`, {
      title: 'Delete this book?',
      content: () => html`<p>Right Ho, Jeeves will be removed from your list. This can't be undone.</p>`,
      actions: [
        cancel,
        // a red delete button, from the double-decker category brand
        { text: 'Delete', value: 'delete-book', color: 'double-decker' }
      ],
      data: { id: 'right-ho-jeeves' }
    })
  },
  {
    label: 'Loading',
    run: () => showWithCode(`CorkModalModel.show({
  title: 'Renew Right Ho, Jeeves?',
  content: () => html\`<p>It will be due in three weeks.</p>\`,
  actions: [
    { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
    { text: 'Renew', value: 'renew', disableOnLoading: true, disableClose: true }
  ],
  data: { id: 'right-ho-jeeves' },
  actionCallback: async action => {
    if ( action.value !== 'renew' ) return;
    CorkModalModel.setLoading(true);
    // a pretend request
    await new Promise(resolve => setTimeout(resolve, 2000));
    CorkModalModel.setLoading(false);
    CorkModalModel.close();
  }
});`, {
      title: 'Renew Right Ho, Jeeves?',
      content: () => html`<p>It will be due in three weeks.</p>`,
      actions: [
        cancel,
        { text: 'Renew', value: 'renew', disableOnLoading: true, disableClose: true }
      ],
      data: { id: 'right-ho-jeeves' },
      actionCallback: async action => {
        if ( action.value !== 'renew' ) return;
        CorkModalModel.setLoading(true);
        // a pretend request
        await new Promise(resolve => setTimeout(resolve, 2000));
        CorkModalModel.setLoading(false);
        CorkModalModel.close();
      }
    })
  },
  {
    label: 'Form',
    run: () => showWithCode(`CorkModalModel.show({
  title: 'Suggest a book',
  content: () => html\`
    <form id="demo-suggest-form">
      <div class="field-container">
        <label for="demo-suggest-title">Title</label>
        <input id="demo-suggest-title" name="title" type="text" required autofocus>
      </div>
      <div class="field-container">
        <label for="demo-suggest-author">Author</label>
        <input id="demo-suggest-author" name="author" type="text">
      </div>
    </form>
  \`,
  actions: [
    { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
    // submits the form, and sends its values as e.data.formData
    { text: 'Suggest', value: 'suggest', form: 'demo-suggest-form' }
  ]
});`, {
      title: 'Suggest a book',
      content: () => html`
        <form id="demo-suggest-form">
          <div class="field-container">
            <label for="demo-suggest-title">Title</label>
            <input id="demo-suggest-title" name="title" type="text" required autofocus>
          </div>
          <div class="field-container">
            <label for="demo-suggest-author">Author</label>
            <input id="demo-suggest-author" name="author" type="text">
          </div>
        </form>
      `,
      actions: [
        cancel,
        // submits the form, and sends its values as e.data.formData
        { text: 'Suggest', value: 'suggest', form: 'demo-suggest-form' }
      ]
    })
  },
  {
    label: 'Long content',
    run: () => showWithCode(`CorkModalModel.show({
  title: 'The Jeeves stories',
  content: () => html\`\${Array.from({ length: 30 }, (v, i) => html\`<p>Story \${i + 1}: Bertie gets into a scrape, and Jeeves gets him out.</p>\`)}\`,
  actions: [{ text: 'Close', value: 'dismiss' }]
});`, {
      title: 'The Jeeves stories',
      content: () => html`${Array.from({ length: 30 }, (v, i) => html`<p>Story ${i + 1}: Bertie gets into a scrape, and Jeeves gets him out.</p>`)}`,
      actions: [{ text: 'Close', value: 'dismiss' }]
    })
  },
  {
    label: 'Full width',
    run: () => showWithCode(`CorkModalModel.show({
  title: 'Full width',
  content: () => html\`<p>95% of the window's width at every size.</p>\`,
  fullWidth: true
});`, {
      title: 'Full width',
      content: () => html`<p>95% of the window's width at every size.</p>`,
      fullWidth: true
    })
  }
];

// Starting markup for the cork-app-modal demo. It has no attributes to set: its content comes from CorkModalModel.show()
export default `<cork-app-modal></cork-app-modal>`;
