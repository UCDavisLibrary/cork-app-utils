import STATES from './states.js';
const IGNORE_PROPS = ['id', 'state', 'request', 'payload', 'error'];


/**
 * @class PayloadUtils
 * @description Makes store ids and entries for BaseService requests identified by several parameters, e.g. a search's query and page.
 * @param {Object} opts - Options.
 * @param {String[]} opts.idParts - The id object's properties that make up the id, in order. Required. Missing ones are
 * left out of the id.
 * @param {Object} opts.customKeyFormat - Functions that format a part's value for the id, by part name, e.g.
 * { tags: tags => [...tags].sort().join(',') }.
 * @param {String} opts.separator - Goes between the parts. Default: '/'.
 * @param {Boolean} opts.asJson - Makes ids JSON instead, e.g. '{"q":"cats","page":2}'. The separator isn't used.
 * @property {String[]} idParts - The id parts.
 * @property {Object} customKeyFormat - The part formatters.
 * @property {String} separator - The separator.
 * @property {Boolean} asJson - Whether ids are JSON.
 * @example <caption>A payload application module</caption>
 * // payload.js
 * // import this module to each service that needs it.
 * import { PayloadUtils } from '@ucd-lib/cork-app-utils';
 *
 * const payload = new PayloadUtils({
 *   idParts: ['action', 'q', 'page', 'tags'],
 *   customKeyFormat: {
 *     // the same tags in any order give the same id
 *     tags: tags => [...tags].sort().join(',')
 *   }
 * });
 *
 * export default payload;
 *
 * @example <caption>In a service</caption>
 * import payload from '../utils/payload.js';
 *
 * async search(q, page=1, tags=[]) {
 *   const ido = { q, page, tags };
 *   const id = payload.getKey(ido);
 *   const store = this.store.data.search;
 *
 *   await this.checkRequesting(
 *     id, store,
 *     () => this.request({
 *       url: '/api/search',
 *       qs: { q, page, tags: tags.join(',') },
 *       checkCached: () => store.get(id),
 *       onUpdate: resp => this.store.set(payload.generate(ido, resp), store)
 *     })
 *   );
 *
 *   return store.get(id);
 * }
 *
 * @example <caption>The id object can't be empty</caption>
 * // with none of the idParts set, the id is '', and BaseStore.set() throws 'Cannot set data without an id'.
 * // Here, opts can be empty, so action is always set
 * import { PayloadUtils } from '@ucd-lib/cork-app-utils';
 *
 * const payload = new PayloadUtils({ idParts: ['action', 'sort', 'minCount'] });
 *
 * async getAllBookTags(opts={}) {
 *   const ido = { action: 'getAllBookTags', ...opts };
 *   // getAllBookTags() gives 'action:getAllBookTags'. Without action, it would be ''
 *   // getAllBookTags({ sort: 'count' }) gives 'action:getAllBookTags/sort:count'
 *   const id = payload.getKey(ido);
 *   const store = this.store.data.tags;
 *
 *   await this.checkRequesting(
 *     id, store,
 *     () => this.request({
 *       url: '/api/book/tags',
 *       qs: opts,
 *       checkCached: () => store.get(id),
 *       onUpdate: resp => this.store.set(payload.generate(ido, resp), store)
 *     })
 *   );
 *
 *   return store.get(id);
 * }
 */
class PayloadUtils {
  
  constructor(opts={}) {

    this.idParts = opts.idParts;
    this.customKeyFormat = opts.customKeyFormat;
    this.separator = opts.separator || '/';
    this.asJson = opts.asJson || false;

    if( !this.idParts ) {
      throw new Error('idParts is required');
    }
  }

  /**
   * @description Makes a string id from an id object, from the idParts in order, as part:value joined by the separator.
   * With asJson, it's a JSON object of the parts instead. Parts the object doesn't have, or that are undefined, are left out.
   *
   * If none of the parts are set, the id is '', which BaseStore.set() won't take. (With asJson, it's '{}', which works.)
   * @param {Object} ido - The id object, e.g. a request's parameters.
   * @returns {String}
   * @example
   * const payload = new PayloadUtils({ idParts: ['q', 'page'] });
   * payload.getKey({ q: 'cats', page: 2 }); // 'q:cats/page:2'
   * payload.getKey({ q: 'cats' });          // 'q:cats'
   * payload.getKey({ q: undefined });       // '': BaseStore.set() throws an error for an entry with this id
   *
   * const jsonPayload = new PayloadUtils({ idParts: ['q', 'page'], asJson: true });
   * jsonPayload.getKey({ q: 'cats', page: 2 }); // '{"q":"cats","page":2}'
   */
  getKey(ido) {
    let id = this.asJson ? {} : [];

    for( let prop of this.idParts ) {
      if( ido[prop] !== undefined ) {
        if( this.customKeyFormat && this.customKeyFormat[prop] ) {
          this._addKeyPart(id, prop, this.customKeyFormat[prop](ido[prop]));
        } else {
          this._addKeyPart(id, prop, ido[prop]);
        }
      }
    }

    return this.asJson ? JSON.stringify(id) : id.join(this.separator);
  }

  /**
   * @description Adds a part to a key being built by getKey().
   * @private
   * @param {Array|Object} key - The key so far.
   * @param {String} prop - The part name.
   * @param {*} value - The part's (formatted) value.
   */
  _addKeyPart(key, prop, value) {
    if( this.asJson ) {
      key[prop] = value;
    } else {
      key.push(prop+':'+value);
    }
  }

  /**
   * @description Makes a store entry: { id, state, request, payload, error }, with the id from getKey(). The id object's
   * other properties are copied on too, unless the entry already has them, so an element can tell which request an entry
   * is for. Throws an error if there's no state and args has none of request, payload or error.
   *
   * The id object must have at least one of the idParts set, or the entry's id is '', and BaseStore.set() throws an error.
   * @param {Object} ido - The id object.
   * @param {Object} args - The entry's request, payload or error: usually what BaseService.request()'s onUpdate gets.
   * @param {String} state - The entry's state (see STATES). Default, and recommended: worked out from args. error means
   * ERROR, request LOADING, and payload LOADED.
   * @returns {Object} The store entry.
   * @example <caption>In a request's onUpdate</caption>
   * onUpdate: resp => this.store.set(payload.generate(ido, resp), store)
   *
   * @example <caption>The result</caption>
   * payload.generate({ q: 'cats', page: 2 }, { payload: results });
   * // { id: 'q:cats/page:2', state: 'loaded', request: undefined, payload: results, error: undefined, q: 'cats', page: 2 }
   */
  generate(ido, args={}, state) {
    let id = this.getKey(ido);

    if( !state ) {
      if( args.error !== undefined ) state = STATES.ERROR;
      else if( args.request !== undefined ) state = STATES.LOADING;
      else if( args.payload !== undefined ) state = STATES.LOADED;
      else throw new Error('No state provided');
    }

    let payload = {
      id,
      state,
      request: args.request,
      payload: args.payload,
      error: args.error
    };

    for( let prop in ido ) {
      if( IGNORE_PROPS.indexOf(prop) > -1 ) continue;
      if( payload[prop] === undefined ) {
        payload[prop] = ido[prop];
      }
    }

    return payload;
  }
}

export default PayloadUtils;