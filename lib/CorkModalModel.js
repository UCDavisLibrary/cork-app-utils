import { BaseModel } from './BaseModel.js';
import Registry from './Registry.js';

/**
 * @class CorkModalModel
 * @description The class of the CorkModalModel instance, which this module exports. See that instead.
 */
class CorkModalModel extends BaseModel {

  constructor() {
    super();
    this.events = {
      APP_MODAL_OPEN: 'app-modal-open',
      APP_MODAL_CLOSE: 'app-modal-close',
      APP_MODAL_ACTION: 'app-modal-action',
      APP_MODAL_UPDATE_REQUEST: 'app-modal-update-request',
      APP_MODAL_LOADING: 'app-modal-loading'
    };
    this.register('CorkModalModel');
  }

  /**
   * @description Opens the modal.
   * @param {Object} opts - Options. All are optional.
   * @param {String} opts.title - The title. Default: none, so the top row shows only the close button.
   * @param {Function|TemplateResult} opts.content - The content: a function that returns a Lit TemplateResult, which is called on
   * every render, so requestUpdate() redraws it, or a TemplateResult.
   * @param {Object[]} opts.actions - The buttons, in order. Default: a Cancel button, { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' }.
   * Each has:
   * - text: the button's text;
   * - value: sent as e.action.value in app-modal-action, e.g. 'delete-book';
   * - invert: true for campus's inverted (outlined) button. Default: a primary button;
   * - color: a campus category brand to color the button with, e.g. 'rec-pool' for category-brand--rec-pool. Needs cork-theme's
   *   global stylesheet;
   * - disableOnLoading: true to disable the button, and show a spinner on it, while loading (see setLoading);
   * - disableClose: true to keep the modal open after the button is pressed;
   * - customDismissAction: true to make the close button and Escape key send this button's action, instead of 'dismiss';
   * - form: the id of a form in the content, which the button submits. The action is sent once the form is valid and submitted,
   *   with the form's values as data.formData.
   * @param {Object} opts.data - Anything, sent with every action as e.data. Default: {}
   * @param {Function} opts.actionCallback - Called with (action, modalElement) when a button is pressed, before the modal closes
   * and before app-modal-action is sent. Can be async. Return (or resolve to) { abortModalAction: true } to keep the modal open
   * and send no action.
   * @param {Boolean} opts.fullWidth - Makes the modal 95% of the window's width at every size.
   * @param {Boolean} opts.reloadLast - Reopens the last modal as it was, ignoring the other options.
   * @example
   * this.CorkModalModel.show({
   *   title: 'Right Ho, Jeeves',
   *   content: () => html`<p>P. G. Wodehouse, 1934.</p>`
   * });
   */
  show(opts={}) {
    const options = {
      title: '',
      content: '',
      data: {},
      ...opts
    };
    if ( !options.actions ) {
      options.actions = [{ text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' }];
    }
    this.emit(this.events.APP_MODAL_OPEN, options);
  }

  /**
   * @description Closes the modal.
   * @param {Object} opts - Sent as the app-modal-close event's payload.
   * @example
   * this.CorkModalModel.close();
   */
  close(opts={}) {
    this.emit(this.events.APP_MODAL_CLOSE, opts);
  }

  /**
   * @description Redraws the open modal's content, e.g. after data its content function reads has changed.
   * @example
   * this.CorkModalModel.requestUpdate();
   */
  requestUpdate() {
    this.emit(this.events.APP_MODAL_UPDATE_REQUEST, {});
  }

  /**
   * @description Sets whether the modal is loading. While it is, buttons with disableOnLoading are disabled, and show a spinner.
   * @param {Boolean} loading - Whether it's loading.
   * @example
   * this.CorkModalModel.setLoading(true);
   * await this.BookModel.renew(id);
   * this.CorkModalModel.setLoading(false);
   */
  setLoading(loading) {
    this.emit(this.events.APP_MODAL_LOADING, { loading: !!loading });
  }
}

/**
 * @const CorkModalModel
 * @description The model behind {@link cork-app-modal} (@ucd-lib/cork-app-utils/elements/cork-app-modal): the app's one modal dialog,
 * opened from anywhere in the app with show(). Put a single cork-app-modal on the page, e.g. in the app's main element.
 *
 * It emits its events on the EventBus, so a LitCorkUtils element that injects it handles them by name, e.g. the buttons'
 * app-modal-action with _onAppModalAction(e). Check e.action.value to see which button was pressed.
 *
 * Registered as 'CorkModalModel'. If another copy of cork-app-utils on the page already registered it, that one is used.
 * @property {Object} events - APP_MODAL_OPEN ('app-modal-open'), APP_MODAL_CLOSE ('app-modal-close'), APP_MODAL_ACTION
 * ('app-modal-action'), APP_MODAL_UPDATE_REQUEST ('app-modal-update-request') and APP_MODAL_LOADING ('app-modal-loading').
 * @example <caption>Asking before a change</caption>
 * import { LitElement, html } from 'lit';
 * import { Mixin, LitCorkUtils } from '@ucd-lib/cork-app-utils';
 *
 * export default class BookList extends Mixin(LitElement).with(LitCorkUtils) {
 *
 *   constructor() {
 *     super();
 *     this._injectModel('CorkModalModel', 'BookModel');
 *   }
 *
 *   _confirmDelete(book) {
 *     this.CorkModalModel.show({
 *       title: 'Delete this book?',
 *       content: () => html`<p>${book.title} will be removed from your list.</p>`,
 *       actions: [
 *         { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
 *         { text: 'Delete', value: 'delete-book' }
 *       ],
 *       data: { id: book.id }
 *     });
 *   }
 *
 *   // called for every button: check which one
 *   _onAppModalAction(e) {
 *     if ( e.action.value !== 'delete-book' ) return;
 *     this.BookModel.delete(e.data.id);
 *   }
 * }
 *
 * @example <caption>Waiting for a request before closing</caption>
 * this.CorkModalModel.show({
 *   title: 'Renew Right Ho, Jeeves?',
 *   content: () => html`<p>It will be due in three weeks.</p>`,
 *   actions: [
 *     { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
 *     // stays open, and is disabled with a spinner while loading
 *     { text: 'Renew', value: 'renew', disableOnLoading: true, disableClose: true }
 *   ],
 *   actionCallback: async action => {
 *     if ( action.value !== 'renew' ) return;
 *     this.CorkModalModel.setLoading(true);
 *     const res = await this.BookModel.renew(id);
 *     this.CorkModalModel.setLoading(false);
 *     if ( res.state === 'loaded' ) this.CorkModalModel.close();
 *   }
 * });
 *
 * @example <caption>A form</caption>
 * // the Suggest button submits the form, so required fields are checked first, and Enter in a field submits too.
 * // app-modal-action fires on submit, with the form's values in e.data.formData
 * this.CorkModalModel.show({
 *   title: 'Suggest a book',
 *   content: () => html`
 *     <form id="suggest-form">
 *       <div class="field-container">
 *         <label for="suggest-title">Title</label>
 *         <input id="suggest-title" name="title" required autofocus>
 *       </div>
 *     </form>
 *   `,
 *   actions: [
 *     { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
 *     { text: 'Suggest', value: 'suggest', form: 'suggest-form' }
 *   ]
 * });
 *
 * _onAppModalAction(e) {
 *   if ( e.action.value === 'suggest' ) this.BookModel.suggest(e.data.formData);
 * }
 *
 * @example <caption>A form saved through a model, with server-side validation</caption>
 * // in a LitCorkUtils element that injects CorkModalModel and BookModel.
 * // The inputs write to this.payload, and actionCallback saves it. A 422 response keeps the modal open, with the server's
 * // messages shown in the form. Anything else closes it
 * _editBook(book) {
 *   this.payload = { id: book.id, title: book.title, author: book.author };
 *   this.errors = {};
 *
 *   this.CorkModalModel.show({
 *     title: 'Edit book',
 *     // reads this.payload and this.errors on every render, so requestUpdate() shows new errors
 *     content: () => html`
 *       <form id="edit-book-form">
 *         <div class="field-container">
 *           <label for="edit-book-title">Title</label>
 *           <input id="edit-book-title" name="title" required autofocus
 *             .value=${this.payload.title || ''}
 *             @input=${e => this.payload.title = e.target.value}>
 *           ${this.errors.title ? html`<p class="alert alert--error">${this.errors.title}</p>` : ''}
 *         </div>
 *         <div class="field-container">
 *           <label for="edit-book-author">Author</label>
 *           <input id="edit-book-author" name="author"
 *             .value=${this.payload.author || ''}
 *             @input=${e => this.payload.author = e.target.value}>
 *           ${this.errors.author ? html`<p class="alert alert--error">${this.errors.author}</p>` : ''}
 *         </div>
 *       </form>
 *     `,
 *     actions: [
 *       { text: 'Cancel', value: 'dismiss', invert: true, color: 'secondary' },
 *       // submits the form, so required fields are checked in the browser first; disabled, with a spinner, while saving
 *       { text: 'Save', value: 'save-edit-book-form', form: 'edit-book-form', disableOnLoading: true }
 *     ],
 *     actionCallback: async action => {
 *       if ( action.value !== 'save-edit-book-form' ) return;
 *
 *       this.CorkModalModel.setLoading(true);
 *       const res = await this.BookModel.update(this.payload);
 *       this.CorkModalModel.setLoading(false);
 *
 *       // the server rejected the values: show its messages, and keep the modal open.
 *       // res.error.payload is the response body (here, { errors: { title: '...' } }, but it's whatever your API sends)
 *       if ( res?.error?.response?.status == 422 ) {
 *         this.errors = res.error.payload?.errors || {};
 *         this.CorkModalModel.requestUpdate();
 *         return { abortModalAction: true };
 *       }
 *
 *       // saved, or another error (e.g. shown by an app-wide error handler): the modal closes, and app-modal-action is sent
 *     }
 *   });
 * }
 *
 * @example <caption>Without injecting it</caption>
 * import { CorkModalModel } from '@ucd-lib/cork-app-utils';
 *
 * CorkModalModel.show({ title: 'Saved', content: () => html`<p>Your list was saved.</p>` });
 */
const model = Registry.models.CorkModalModel || new CorkModalModel();

export default model;
