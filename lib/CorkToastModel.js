import { BaseModel } from './BaseModel.js';
import Registry from './Registry.js';
import EventBus from './EventBus.js';

/**
 * @class CorkToastModel
 * @description The class of the CorkToastModel instance, which this module exports. See that instead.
 */
class CorkToastModel extends BaseModel {

  constructor() {
    super();
    this.events = {
      APP_TOAST_SHOW: 'app-toast-show',
      APP_TOAST_CLEAR: 'app-toast-clear'
    };

    // cork-toast's own types, with its icons and colors
    this.types = [
      { name: 'basic', builtIn: true },
      { name: 'success', builtIn: true },
      { name: 'error', builtIn: true, alert: true }
    ];

    // toasts waiting for the next page (see show's showOnPageLoad)
    this._pending = [];
    EventBus.on('app-state-update', e => this._onAppStateUpdate(e));

    this.register('CorkToastModel');
  }

  /**
   * @description Shows a toast, or queues it behind the toasts already showing or waiting.
   * @param {String|Object} text - The message. Or all the options, as one object.
   * @param {Object} opts - Options.
   * @param {String} opts.text - The message, if it isn't the first argument.
   * @param {String} opts.type - The type, by name: 'basic' (the default), 'success', 'error', or one added with registerType().
   * @param {Object} opts.link - A link shown under the message: { href, text }.
   * @param {Number} opts.displayTime - Milliseconds to show it for. 0 keeps it until it's closed. Default: the type's, or
   * cork-app-toast's default-display-time (5000).
   * @param {Number} opts.animationTime - Milliseconds for it to slide in and out. Default: cork-app-toast's default-animation-time (300).
   * @param {Boolean} opts.showOnPageLoad - Waits to show it until the app's location changes, e.g. a "Saved" toast after a form
   * that then goes to another page. Needs cork-app-state's AppStateModel; without it, the toast shows straight away.
   * @example
   * this.CorkToastModel.show('Right Ho, Jeeves was added to your list.', { type: 'success' });
   */
  show(text, opts={}) {
    const options = typeof text === 'object' && text !== null ? { ...text } : { ...opts, text };
    if ( options.showOnPageLoad ) {
      delete options.showOnPageLoad;
      const appState = Registry.models.AppStateModel;
      if ( appState ) {
        this._pending.push({ options, fromPath: appState.location?.fullpath });
        return;
      }
    }
    this.emit(this.events.APP_TOAST_SHOW, options);
  }

  /**
   * @description Hides the toast showing now, and drops every toast waiting, including those held for the next page.
   * @example
   * // e.g. on sign out
   * this.CorkToastModel.clear();
   */
  clear() {
    this._pending = [];
    this.emit(this.events.APP_TOAST_CLEAR, {});
  }

  /**
   * @description Adds a type of toast, or replaces one with the same name, including a built-in one.
   * @param {Object} type - The type.
   * @param {String} type.name - Its name, used as show()'s type option. Required.
   * @param {TemplateResult} type.icon - Its icon, as a Lit template, e.g. html`<cork-icon icon="fas.book"></cork-icon>` or an svg.
   * Without one, it has no icon.
   * @param {String} type.color - A brand color name for the icon, e.g. 'redwood', which uses var(--redwood).
   * @param {Boolean} type.alert - Makes screen readers announce it straight away, interrupting them, as errors are.
   * @param {Number} type.displayTime - Its default time to show, in milliseconds.
   * @example
   * import { html } from 'lit';
   *
   * this.CorkToastModel.registerType({
   *   name: 'reminder',
   *   icon: html`<cork-icon icon="fas.book"></cork-icon>`,
   *   color: 'redwood',
   *   displayTime: 8000
   * });
   *
   * this.CorkToastModel.show('Right Ho, Jeeves is due tomorrow.', { type: 'reminder' });
   */
  registerType(type={}) {
    if ( !type.name ) throw new Error('A toast type needs a name');
    const entry = { ...type, builtIn: false };
    const i = this.types.findIndex(t => t.name === type.name);
    if ( i > -1 ) this.types[i] = entry;
    else this.types.push(entry);
  }

  /**
   * @description Gets a type by name.
   * @param {String} name - The type's name.
   * @returns {Object|null} The type: { name, builtIn, icon, color, alert, displayTime }, or null if there isn't one.
   */
  getType(name) {
    return this.types.find(t => t.name === name) || null;
  }

  /**
   * @description Shows the toasts held for the next page, once the app's location has changed.
   * @param {Object} e - cork-app-state's app state.
   */
  _onAppStateUpdate(e) {
    if ( !this._pending.length ) return;
    const path = e?.location?.fullpath;
    const ready = this._pending.filter(p => p.fromPath !== path);
    this._pending = this._pending.filter(p => p.fromPath === path);
    ready.forEach(p => this.emit(this.events.APP_TOAST_SHOW, p.options));
  }
}

/**
 * @const CorkToastModel
 * @description The model behind {@link cork-app-toast} (@ucd-lib/cork-app-utils/elements/cork-app-toast): the app's toasts, short
 * messages at the bottom of the window, shown one after another from anywhere in the app with show().
 * Put a single cork-app-toast on the page, e.g. in the app's main element. It's built on cork-theme's {@link cork-toast}.
 *
 * Toasts have a type: 'basic' (no icon), 'success' (a green check), 'error' (a red exclamation, announced straight away), or one
 * the app adds with registerType().
 *
 * Registered as 'CorkToastModel'. If another copy of cork-app-utils on the page already registered it, that one is used.
 * @property {Object} events - APP_TOAST_SHOW ('app-toast-show') and APP_TOAST_CLEAR ('app-toast-clear').
 * @property {Object[]} types - The types, built-in and registered.
 * @example <caption>A message</caption>
 * import { LitElement } from 'lit';
 * import { Mixin, LitCorkUtils } from '@ucd-lib/cork-app-utils';
 *
 * export default class BookDetail extends Mixin(LitElement).with(LitCorkUtils) {
 *
 *   constructor() {
 *     super();
 *     this._injectModel('CorkToastModel', 'BookModel');
 *   }
 *
 *   async _addToList() {
 *     const res = await this.BookModel.addToList(this.bookId);
 *     if ( res.state === 'loaded' ) {
 *       this.CorkToastModel.show('Right Ho, Jeeves was added to your list.', { type: 'success' });
 *     } else {
 *       this.CorkToastModel.show({ text: 'The book couldn\'t be added.', type: 'error' });
 *     }
 *   }
 * }
 *
 * @example <caption>With a link</caption>
 * this.CorkToastModel.show('Right Ho, Jeeves couldn\'t be renewed.', {
 *   type: 'error',
 *   link: { href: '/account/holds', text: 'See your holds' },
 *   // keep it until it's closed, so there's time to follow the link
 *   displayTime: 0
 * });
 *
 * @example <caption>After going to another page</caption>
 * // e.g. after saving a form that then goes back to the list: shown once the location changes
 * this.CorkToastModel.show('Your list was saved.', { type: 'success', showOnPageLoad: true });
 * this.AppStateModel.setLocation('/lists');
 *
 * @example <caption>A type of your own</caption>
 * import { html } from 'lit';
 *
 * // once, e.g. where the app starts
 * CorkToastModel.registerType({
 *   name: 'reminder',
 *   icon: html`<cork-icon icon="fas.book"></cork-icon>`,
 *   color: 'redwood'
 * });
 *
 * this.CorkToastModel.show('Right Ho, Jeeves is due tomorrow.', { type: 'reminder' });
 *
 * @example <caption>Clearing them</caption>
 * // hides the toast showing now, and drops the rest
 * this.CorkToastModel.clear();
 *
 * @example <caption>Without injecting it into an element</caption>
 * import { CorkToastModel } from '@ucd-lib/cork-app-utils';
 *
 * CorkToastModel.show('Saved');
 */
const model = Registry.models.CorkToastModel || new CorkToastModel();

export default model;
