import { LitElement } from 'lit';
import { render, styles } from './cork-app-toast.tpl.js';

import '@ucd-lib/cork-theme/elements/cork-toast';
import { MainDomElementMixin } from '@ucd-lib/cork-theme/utils/mixins';

import Mixin from '../../lib/Mixin.js';
import LitCorkUtils from '../../lib/LitCorkUtils.js';
// registers the CorkToastModel, which the element injects
import '../../lib/CorkToastModel.js';

/**
 * @description The app's toasts: short messages at the bottom of the window, shown one after another from anywhere in the app
 * with {@link CorkToastModel#show|CorkToastModel.show()}, and built on cork-theme's {@link cork-toast}. Put one on the page, e.g. in
 * the app's main element.
 *
 * Toasts are queued: each one shows once the one before has hidden. A toast without text is ignored, and an unknown type is shown
 * as basic, each with a console warning.
 *
 * For examples of showing toasts, types and clearing them, see {@link CorkToastModel}.
 *
 * Needs lit and @ucd-lib/cork-theme, which are optional peer dependencies of cork-app-utils.
 * @property {Number} defaultDisplayTime - Milliseconds a toast shows for, unless its options or type say otherwise.
 * Default: 5000. Attribute: default-display-time.
 * @property {String} position - Where the toasts appear: 'bottom-left' (the default), 'bottom-center' or 'bottom-right'.
 * Attribute: position.
 * @property {Number} defaultAnimationTime - Milliseconds a toast takes to slide in and out, unless its options say otherwise.
 * Default: 300. Attribute: default-animation-time.
 * @example <caption>Import</caption>
 * import '@ucd-lib/cork-app-utils/elements/cork-app-toast';
 *
 * // or the class only, without registering the element:
 * import CorkAppToast from '@ucd-lib/cork-app-utils/elements/cork-app-toast/cork-app-toast.js';
 *
 * @example <caption>On the page</caption>
 * <!-- once, e.g. in the app's main element's template -->
 * <cork-app-toast></cork-app-toast>
 *
 * <!-- or with longer toasts, at the bottom right -->
 * <cork-app-toast default-display-time="8000" position="bottom-right"></cork-app-toast>
 *
 * @see {@link CorkToastModel} for examples of showing toasts, adding types, and clearing them.
 */
export default class CorkAppToast extends Mixin(LitElement)
  .with(LitCorkUtils, MainDomElementMixin) {

  static get properties() {
    return {
      defaultDisplayTime: { type: Number, attribute: 'default-display-time' },
      defaultAnimationTime: { type: Number, attribute: 'default-animation-time' },
      position: { type: String },
      _current: { state: true }
    }
  }

  static get styles() {
    return styles();
  }

  constructor() {
    super();
    this.render = render.bind(this);

    this.defaultDisplayTime = 5000;
    this.defaultAnimationTime = 300;
    this.position = 'bottom-left';
    this._current = null;
    this.queue = [];
    this._processing = false;

    this._injectModel('CorkToastModel');
  }

  /**
   * @description The cork-toast the element renders.
   * @returns {HTMLElement|null}
   */
  get toastEle(){
    return this.querySelector('cork-toast');
  }

  /**
   * @description Called for CorkToastModel's app-toast-show event: checks the toast and queues it.
   * @param {Object} e - The options given to show().
   */
  _onAppToastShow(e){
    if ( !e?.text ) {
      this.logger.warn('Toast shown without text', e);
      return;
    }
    let type = this.CorkToastModel.getType(e.type || 'basic');
    if ( !type ) {
      this.logger.warn(`Unknown toast type '${e.type}', shown as basic`);
      type = this.CorkToastModel.getType('basic');
    }
    this.queue.push({
      text: e.text,
      link: e.link || null,
      type,
      displayTime: e.displayTime ?? type.displayTime ?? this.defaultDisplayTime,
      animationTime: e.animationTime ?? this.defaultAnimationTime
    });
    this._processQueue();
  }

  /**
   * @description Called for CorkToastModel's app-toast-clear event: drops the queue, and hides the toast showing now.
   */
  _onAppToastClear(){
    this.queue = [];
    this.toastEle?.hide({ reason: 'clear' });
  }

  /**
   * @description Shows the queued toasts one after another, until the queue is empty. Does nothing if it's already running.
   * @returns {Promise<void>}
   */
  async _processQueue(){
    if ( this._processing ) return;
    this._processing = true;
    while ( this.queue.length ) {
      const item = this.queue.shift();
      this._current = item;
      await this.updateComplete;
      await this.toastEle.show();
      // let it slide out before the next one slides in
      await new Promise(resolve => setTimeout(resolve, item.animationTime));
    }
    this._current = null;
    this._processing = false;
  }

  /**
   * @description Registers the element as a custom element.
   * @param {String} tagName - Tag name to register. Default: 'cork-app-toast'
   */
  static define(tagName='cork-app-toast'){
    if ( !customElements.get(tagName) ) customElements.define(tagName, this);
  }

}
