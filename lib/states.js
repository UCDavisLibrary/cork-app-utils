/**
 * @const STATES
 * @description The standard states of a store entry (a "state payload"). BaseStore sets them as this.STATE.
 * When an entry has no state, BaseStore.set() and PayloadUtils.generate() work it out from its fields: an error field
 * means ERROR, a request field LOADING, and a payload field LOADED.
 * @property {String} INIT - 'init': nothing requested yet.
 * @property {String} LOADING - 'loading': a request is in progress. The entry's request field holds its promise.
 * @property {String} LOADED - 'loaded': the entry's payload field holds the data.
 * @property {String} ERROR - 'error': the request failed. The entry's error field holds the details.
 * @property {String} SAVING - 'saving'
 * @property {String} SAVE_ERROR - 'save-error'
 * @property {String} SAVE_SUCCESS - 'save-success'
 * @property {String} DELETING - 'deleting'
 * @property {String} DELETE_ERROR - 'delete-error'
 * @property {String} DELETED - 'deleted'
 * @example <caption>Checking a model's response</caption>
 * import { STATES } from '@ucd-lib/cork-app-utils';
 *
 * const res = await this.BookModel.get(id);
 * if ( res.state === STATES.LOADED ) {
 *   this.book = res.payload;
 * } else if ( res.state === STATES.ERROR ) {
 *   this.logger.error('Could not load book', res.error);
 * }
 *
 * @example <caption>In a store</caption>
 * // BaseStore sets this.STATE
 * this.data.byId.set(id, { id, state: this.STATE.SAVING });
 */
const STATES = {
  INIT         : 'init',
  LOADING      : 'loading',
  LOADED       : 'loaded',
  ERROR        : 'error',
  SAVING       : 'saving',
  SAVE_ERROR   : 'save-error',
  SAVE_SUCCESS : 'save-success',
  DELETING     : 'deleting',
  DELETE_ERROR : 'delete-error',
  DELETED      : 'deleted'
}

export default STATES;