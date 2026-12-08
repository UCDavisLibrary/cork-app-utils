import { LitElement } from 'lit';
import { render, styles } from './cork-app-modal.tpl.js';

import '@ucd-lib/cork-theme/elements/cork-modal';
import { MainDomElementMixin } from '@ucd-lib/cork-theme/utils/mixins';

import Mixin from '../../lib/Mixin.js';
import LitCorkUtils from '../../lib/LitCorkUtils.js';
// registers the CorkModalModel, which the element injects
import '../../lib/CorkModalModel.js';

/**
 * @description The app's modal dialog, opened from anywhere in the app with {@link CorkModalModel#show|CorkModalModel.show()},
 * and built on cork-theme's {@link cork-modal}. Put one on the page, e.g. in the app's main element. It has no attributes to set: the title, content and
 * buttons all come from show().
 *
 * A button press sends app-modal-action on the EventBus, with the button's action and the data given to show(), so any
 * LitCorkUtils element that injects CorkModalModel can handle it with _onAppModalAction(e). The close button and the Escape key
 * send the 'dismiss' action, or the action marked customDismissAction.
 *
 * For examples of opening it, handling its buttons, forms and loading states, see {@link CorkModalModel}.
 *
 * It renders into the page, not a shadow root, so the content and buttons get the page's styles.
 * Needs lit and @ucd-lib/cork-theme, which are optional peer dependencies of cork-app-utils.
 * @property {Boolean} loading - Whether the modal is loading. Buttons with disableOnLoading are disabled, and show a spinner, while
 * it is. Set by {@link CorkModalModel#setLoading|CorkModalModel.setLoading()}, and turned off whenever the modal opens. Attribute: loading.
 * @example <caption>Import</caption>
 * import '@ucd-lib/cork-app-utils/elements/cork-app-modal';
 *
 * // or the class only, without registering the element:
 * import CorkAppModal from '@ucd-lib/cork-app-utils/elements/cork-app-modal/cork-app-modal.js';
 *
 * @example <caption>On the page</caption>
 * <!-- once, e.g. in the app's main element's template -->
 * <cork-app-modal></cork-app-modal>
 *
 * @see {@link CorkModalModel} for examples of opening it, handling its buttons, forms and loading states.
 */
export default class CorkAppModal extends Mixin(LitElement)
  .with(LitCorkUtils, MainDomElementMixin) {

  static get properties() {
    return {
      loading: { type: Boolean, reflect: true },
      modalTitle: { state: true },
      modalContent: { state: true },
      actions: { state: true },
      data: { state: true },
      fullWidth: { state: true },
      _openCount: { state: true }
    }
  }

  static get styles() {
    return styles();
  }

  constructor() {
    super();
    this.render = render.bind(this);

    this.loading = false;
    this._openCount = 0;
    // the options of the last open, for show({ reloadLast: true })
    this._last = null;
    // set while closing because of the model's close(), so the element doesn't send a close of its own
    this._closingFromModel = false;
    this._clear();

    this.addEventListener('submit', this._onSubmit.bind(this));

    this._injectModel('CorkModalModel');
  }

  /**
   * @description The cork-modal the element renders.
   * @returns {HTMLElement|null}
   */
  get modalEle(){
    return this.querySelector('cork-modal');
  }

  /**
   * @description Opens the modal with the current options.
   */
  async open(){
    this.loading = false;
    this._openCount++;
    await this.updateComplete;
    this.modalEle.show();
  }

  /**
   * @description Closes the modal. Sends app-modal-close with fromSelf: true, unless the model asked for the close.
   * @param {Object} opts - Options.
   * @param {String} opts.reason - Passed on as cork-modal-close's detail.reason. Default: 'method'
   */
  close(opts={}){
    this.modalEle?.close(opts);
  }

  /**
   * @description Resets the options, as when no modal has been shown.
   */
  _clear(){
    this.modalTitle = '';
    this.modalContent = null;
    this.actions = [];
    this.data = {};
    this.actionCallback = null;
    this.fullWidth = false;
    this.customDismissAction = null;
  }

  /**
   * @description Called for CorkModalModel's app-modal-open event: sets the options and opens the modal.
   * @param {Object} e - The options given to show().
   */
  _onAppModalOpen(e){
    const opts = e.reloadLast && this._last ? this._last : e;
    this._last = opts;
    this.modalTitle = opts.title || '';
    this.modalContent = opts.content;
    this.actions = opts.actions || [];
    this.data = opts.data || {};
    this.actionCallback = opts.actionCallback || null;
    this.fullWidth = opts.fullWidth || false;
    this.customDismissAction = this.actions.find(a => a.customDismissAction)?.value || null;
    this.logger.debug('Opening modal', opts);
    this.open();
  }

  /**
   * @description Called for CorkModalModel's app-modal-close event: closes the modal, unless the event came from this element.
   * @param {Object} e - The event's payload.
   */
  _onAppModalClose(e){
    if ( e?.fromSelf ) return;
    if ( !this.modalEle?.open ) return;
    this._closingFromModel = true;
    this.close();
  }

  /**
   * @description Called for CorkModalModel's app-modal-update-request event: redraws the content.
   */
  _onAppModalUpdateRequest(){
    this.requestUpdate();
  }

  /**
   * @description Called for CorkModalModel's app-modal-loading event.
   * @param {Object} e - { loading }
   */
  _onAppModalLoading(e){
    this.loading = !!e.loading;
  }

  /**
   * @description Turns the close button and the Escape key into the dismiss action (or the customDismissAction), so they're
   * handled like the buttons.
   * @param {CustomEvent} e - cork-modal-close-request event
   */
  _onCloseRequest(e){
    e.preventDefault();
    this._onButtonClick(this.customDismissAction || 'dismiss');
  }

  /**
   * @description Sends app-modal-close with fromSelf: true when the modal closes, unless the model asked for the close.
   */
  _onModalClose(){
    const fromModel = this._closingFromModel;
    this._closingFromModel = false;
    this.loading = false;
    if ( !fromModel ) this.CorkModalModel.emit(this.CorkModalModel.events.APP_MODAL_CLOSE, { fromSelf: true });
  }

  /**
   * @description Handles a form submitted by one of the buttons (an action with a form option): sends that action, with the
   * form's values as data.formData. Forms without an action are left alone.
   * @param {SubmitEvent} e - submit event
   */
  _onSubmit(e){
    const form = e.target;
    const actions = this.actions.filter(a => a.form && a.form === form.id);
    if ( !actions.length ) return;
    e.preventDefault();
    const action = actions.find(a => a.value === e.submitter?.value) || actions[0];
    const formData = Object.fromEntries(new FormData(form));
    this._onButtonClick(action.value, { formData });
  }

  /**
   * @description Handles a button press: runs the actionCallback, closes the modal unless the action has disableClose,
   * and sends app-modal-action with the action and data. The close button and Escape key send 'dismiss' even without a
   * matching button.
   * @param {String} actionValue - The action's value.
   * @param {Object} extraData - Added to the data sent with the action, e.g. { formData }.
   * @returns {Promise<void>}
   */
  async _onButtonClick(actionValue, extraData={}){
    const action = this.actions.find(a => a.value === actionValue) || { value: actionValue };
    if ( action.disableOnLoading && this.loading ) return;
    if ( this.actionCallback ) {
      const result = await this.actionCallback(action, this);
      if ( result?.abortModalAction ) return;
    }
    const data = { ...(this.data || {}), ...extraData };
    if ( !action.disableClose ) this.close({ reason: 'action' });
    this.logger.debug(`Modal action: ${action.value}`, data);
    this.CorkModalModel.emit(this.CorkModalModel.events.APP_MODAL_ACTION, { action, data });
  }

  /**
   * @description Registers the element as a custom element.
   * @param {String} tagName - Tag name to register. Default: 'cork-app-modal'
   */
  static define(tagName='cork-app-modal'){
    if ( !customElements.get(tagName) ) customElements.define(tagName, this);
  }

}
