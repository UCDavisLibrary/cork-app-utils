import {getLogger} from './logger.js';

/**
 * @class LruStore
 * @description A key/value least-recently-used (LRU) cache for use in a cork-app-utils BaseStore.
 * A key's timestamp is updated when it's set or read, and when the store grows past its maximum, the least recently used keys are removed.
 *
 * When used within Basestore.data, BaseStore.init() gives each one an event, named after it, which BaseStore.set() emits.
 * @param {Object} opts - Options.
 * @param {String} opts.name - The store's name. Required. Its event and clearCache's store option use it, e.g. 'book.get'
 * emits 'book-get-update'.
 * @param {Number} opts.maxSize - The most entries to keep. Default: 50.
 * @property {String} name - The store's name.
 * @property {Number} maxSize - The most entries to keep.
 * @property {Map} cache - The entries, by key, each as { value, lastUsed }.
 * @example <caption>In a store</caption>
 * import { BaseStore, LruStore } from '@ucd-lib/cork-app-utils';
 *
 * class BookStore extends BaseStore {
 *   constructor() {
 *     super();
 *     this.data = {
 *       get: new LruStore({ name: 'book.get' }),
 *       search: new LruStore({ name: 'book.search', maxSize: 10 }),
 *       query: new LruStore({ name: 'book.query', maxSize: 10 })
 *     };
 *     this.events = {};
 *   }
 * }
 *
 * @example <caption>Reading and clearing</caption>
 * const entry = BookStore.data.get.get(id);
 * if ( entry?.state === 'loaded' ) console.log(entry.payload);
 *
 * // after a change, remove one entry, or all of them
 * BookStore.data.get.remove(id);
 * BookStore.data.search.purge();
 *
 * @example <caption>Clearing with clearCache utility</caption>
 * // clears by LruStore name, across registered models, without importing their stores
 * import { clearCache } from '@ucd-lib/cork-app-utils';
 *
 * // one LruStore in BookModel's store
 * clearCache({ target: [{ model: 'BookModel', store: 'book.search' }] });
 *
 * // every LruStore in BookModel's store
 * clearCache({ target: [{ model: 'BookModel' }] });
 *
 * // every LruStore in every model, except these
 * clearCache({ skipStores: ['book.get'] });
 */
class LruStore {

  constructor(opts={}) {
    if( !opts.name ) throw new Error('LruStore requires a name');
    if( !opts.maxSize ) opts.maxSize = 50;

    this.logger = getLogger('lru-store');

    this.name = opts.name;
    this.maxSize = opts.maxSize;
    this.cache = new Map();
  }

  /**
   * @description Gets a value, and marks it as recently used.
   * @param {String} key - The key.
   * @returns {*} The value, or null if there isn't one.
   */
  get(key) {
    if (!this.cache.has(key)) {
      return null;
    }

    const wrapper = this.cache.get(key);
    wrapper.lastUsed = Date.now();
    return wrapper.value;
  }

  /**
   * @description Sets a value, and schedules a clean() to remove the least recently used values if the store is too big.
   * Usually called by BaseStore.set(), which also emits the store's event.
   * @param {String} key - The key.
   * @param {*} value - The value.
   */
  set(key, value) {
    this.cache.set(key, {
      value,
      lastUsed: Date.now()
    });
    this.clean();
  }

  /**
   * @description Removes a value.
   * @param {String} key - The key.
   */
  remove(key) {
    this.logger.debug(this.name+' removing ', key);
    this.cache.delete(key);
  }

  /**
   * @description Removes every value.
   */
  purge() {
    this.logger.debug(this.name+' purging');
    this.cache.clear();
  }

  /**
   * @description Removes the least recently used values, beyond maxSize, a second after the last call.
   */
  clean() {
    if( this.debounceTimer) clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this._clean();
    }, 1000);
  }

  /**
   * @description Removes the least recently used values, beyond maxSize, now.
   * @private
   */
  _clean() {
    if( this.cache.size <= this.maxSize) return;

    let keyTime = [];
    this.cache.forEach((value, key) => {
      keyTime.push({key, lastUsed: value.lastUsed});
    });

    keyTime.sort((a, b) => b.lastUsed - a.lastUsed);
    let now = Date.now();

    for (let i = this.maxSize; i < keyTime.length; i++) {
      keyTime[i].lastUsed = now - keyTime[i].lastUsed
      this.logger.debug(this.name+' removing expired key ', keyTime[i]);
      this.cache.delete(keyTime[i].key);
    }
  }

}

export default LruStore;