/**
 * @class BaseMixin
 * @description A minimal base class from cork-app-utils' Polymer days. Its ready() turns on the listening flag that
 * LitCorkUtils checks before calling event handlers. Also set as window.BaseMixin in the browser.
 *
 * New Lit elements don't need it: LitCorkUtils sets listening to true itself.
 * @example <caption>Import</caption>
 * import { BaseMixin } from '@ucd-lib/cork-app-utils';
 */
class BaseMixin {

  /**
   * @description Sets this.listening to true.
   */
  ready() {
    // set listening to true
    this.listening = true;
  }
}

// Set global if available
if( typeof window !== 'undefined' ) {
  window.BaseMixin = BaseMixin;
}

export default BaseMixin;