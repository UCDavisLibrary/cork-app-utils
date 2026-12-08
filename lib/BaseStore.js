import EventBus from './EventBus.js';
import deepEqual from 'fast-deep-equal';
import LruStore from './lru-store.js';
import STATES from './states.js';

/**
 * @class BaseStore
 * @description The base class for an app's stores. A store holds a model's data, and emits an event on the global EventBus
 * whenever an entry changes. Elements that inject the model get those events (see LitCorkUtils).
 *
 * Each entry is a "state payload": { id, state, request, payload, error }, where state is one of STATES. This lets an
 * element show loading and error states as well as data.
 *
 * Usually this.data holds LruStore caches, filled by the service's request() through set(). Each LruStore gets an event
 * named after it when the service sets the store (see init()): 'book.get' emits 'book-get-update', and an element handles
 * it with _onBookGetUpdate().
 * @property {Object} data - The store's data, usually { key: LruStore }.
 * @property {Object} events - Event names, as { KEY: 'event-name' }. Elements that inject the model listen for them.
 * LruStore events are added by init().
 * @property {Object} STATE - The standard states (see STATES).
 * @example <caption>A store</caption>
 * import { BaseStore, LruStore } from '@ucd-lib/cork-app-utils';
 *
 * class BookStore extends BaseStore {
 *
 *   constructor() {
 *     super();
 *
 *     this.data = {
 *       // emits 'book-get-update'
 *       get: new LruStore({ name: 'book.get' }),
 *       // emits 'book-search-update'
 *       search: new LruStore({ name: 'book.search', maxSize: 20 }),
 *       // emits 'book-query-update'
 *       query: new LruStore({ name: 'book.query', maxSize: 20 })
 *     };
 *     this.events = {};
 *   }
 * }
 *
 * const store = new BookStore();
 * export default store;
 *
 * @example <caption>A custom event</caption>
 * class BookStore extends BaseStore {
 *
 *   constructor() {
 *     super();
 *     this.data = {
 *       selected: { state: this.STATE.INIT }
 *     };
 *     this.events = {
 *       SELECTED_UPDATE: 'selected-update'
 *     };
 *   }
 *
 *   setSelected(payload) {
 *     const entry = { state: this.STATE.LOADED, payload };
 *     if ( !this.stateChanged(this.data.selected, entry) ) return;
 *     this.data.selected = entry;
 *     this.emit(this.events.SELECTED_UPDATE, entry);
 *   }
 * }
 *
 * @example <caption>Custom state handling</caption>
 * // a method for each state, called from the service's request() callbacks instead of onUpdate:
 * //   onLoading: request => this.store.setBookLoading(id, request),
 * //   onLoad: result => this.store.setBookLoaded(id, result.body),
 * //   onError: e => this.store.setBookError(id, e)
 * class BookStore extends BaseStore {
 *
 *   constructor() {
 *     super();
 *     this.data = {
 *       get: new LruStore({ name: 'book.get' })
 *     };
 *     this.events = {};
 *   }
 *
 *   // request is the request's promise. Keep it, so another caller can wait for it (see BaseService.checkRequesting)
 *   setBookLoading(id, request) {
 *     this._setBookState({ id, state: this.STATE.LOADING, request });
 *   }
 *
 *   // e.g. reshape the response before elements see it
 *   setBookLoaded(id, payload) {
 *     this._setBookState({ id, state: this.STATE.LOADED, payload: { ...payload, title: payload.title.trim() } });
 *   }
 *
 *   setBookError(id, error) {
 *     this._setBookState({ id, state: this.STATE.ERROR, error });
 *   }
 *
 *   _setBookState(entry) {
 *     const store = this.data.get;
 *     // skip the event if nothing changed
 *     if ( !this.stateChanged(store.get(entry.id), entry) ) return;
 *     // sets the entry and emits 'book-get-update'
 *     this.set(entry, store);
 *   }
 * }
 *
 * @example <caption>App-wide state handling, by extending the base store</caption>
 * // stores/BaseStore.js: the app's own base store, which its stores extend instead. Every set() also updates app-wide state,
 * // here a loading indicator and an error queue, kept by the app's AppStateModel (its own methods, added to cork-app-state's)
 * import { BaseStore as CorkBaseStore, Registry, STATES } from '@ucd-lib/cork-app-utils';
 *
 * export default class BaseStore extends CorkBaseStore {
 *
 *   // opts.loaderSettings and opts.errorSettings are passed on to the AppStateModel
 *   set(payload, store, eventName, opts={}) {
 *     // sets payload.state, if it wasn't given
 *     super.set(payload, store, eventName);
 *
 *     const AppStateModel = Registry.models.AppStateModel;
 *     if ( !AppStateModel ) return;
 *
 *     const loaderSettings = opts.loaderSettings || {};
 *     if ( payload.state === STATES.LOADING ) {
 *       AppStateModel.addLoadingRequest({ payload, loaderSettings });
 *     } else if ( payload.state === STATES.LOADED ) {
 *       AppStateModel.removeLoadingRequest({ payload, loaderSettings });
 *     } else if ( payload.state === STATES.ERROR ) {
 *       AppStateModel.removeLoadingRequest({ payload, loaderSettings });
 *       AppStateModel.addErrorRequest({ payload, errorSettings: opts.errorSettings || {} });
 *     }
 *   }
 * }
 *
 * // stores/BookStore.js
 * import { LruStore } from '@ucd-lib/cork-app-utils';
 * import BaseStore from './BaseStore.js';
 *
 * class BookStore extends BaseStore {
 *   constructor() {
 *     super();
 *     this.data = { get: new LruStore({ name: 'book.get' }) };
 *     this.events = {};
 *   }
 * }
 *
 * // services/BookService.js: in a request, pass the settings as set()'s fourth argument
 * onUpdate: resp => this.store.set(
 *   { ...resp, id }, store, null,
 *   { errorSettings: { message: 'Unable to get book' } }
 * )
 */
class BaseStore {

  constructor() {
    // general states that should be used if possible
    this.STATE = STATES;
  }

  /**
   * @description Adds an event to this.events for each LruStore in this.data, unless it already has one.
   * The event is the store's name, lowercased, with spaces, dots and underscores as dashes, plus '-update'. Its key is the event
   * in upper snake case. A LitCorkUtils element that injects the model handles it with a method named after it (see the examples).
   *
   * Since the name is lowercased, capitals don't start a new word: 'book.replaceMeta' calls _onBookReplacemetaUpdate. Use a dot,
   * underscore or space instead ('book.replace_meta') for _onBookReplaceMetaUpdate.
   *
   * Called when the store is set on a service (this.store = BookStore). Creates this.events if the store hasn't.
   * @example <caption>Event names</caption>
   * // LruStore name        event key                  event                       element method
   * // 'book.get'           BOOK_GET_UPDATE            'book-get-update'           _onBookGetUpdate(e)
   * // 'book.replaceMeta'   BOOK_REPLACEMETA_UPDATE    'book-replacemeta-update'   _onBookReplacemetaUpdate(e)
   * // 'book.replace_meta'  BOOK_REPLACE_META_UPDATE   'book-replace-meta-update'  _onBookReplaceMetaUpdate(e)
   *
   * @example <caption>The element callbacks</caption>
   * // in a LitCorkUtils element, after this._injectModel('BookModel')
   * _onBookGetUpdate(e) {
   *   if ( e.state === 'loaded' ) this.book = e.payload;
   * }
   *
   * // for an LruStore named 'book.replaceMeta'
   * _onBookReplacemetaUpdate(e) {
   *   if ( e.state === 'loaded' ) this.meta = e.payload;
   * }
   */
  init() {
    if( !this.events ) this.events = {};
    for( let key in this.data ) {
      if( this.data[key] instanceof LruStore ) {
        let name = this.data[key].name;
        let event = name.replace(/[\s\._]/g, '-').toLowerCase()+ '-update';
        let eventKey = event.replace(/-/g, '_').toUpperCase();
        if( !this.events[eventKey] ) {
          this.events[eventKey] = event;
        }
      }
    }
  }

  /**
   * @description The global EventBus.
   * @returns {Object}
   */
  get EventBus() {
    return EventBus;
  }

  /**
   * @description Sets an entry in an LruStore, and emits its event. Usually called from a request's onUpdate callback (see
   * BaseService.request), which passes { request }, { payload } or { error } as the request goes.
   *
   * Throws an error if the entry has no id, if there's no store, or if it has no state and none of request, payload or error.
   * @param {Object} payload - The entry: { id, state, request, payload, error }. Without a state, an error field makes it
   * ERROR, a request field LOADING, and a payload field LOADED.
   * @param {LruStore} store - The LruStore to set it in.
   * @param {String} eventName - The event to emit. Default: the store's event (see init()).
   * @example <caption>From a service request</caption>
   * onUpdate: resp => this.store.set({ ...resp, id }, this.store.data.get)
   *
   * @example <caption>With PayloadUtils</caption>
   * onUpdate: resp => this.store.set(payload.generate(ido, resp), this.store.data.search)
   */
  set(payload, store, eventName) {
    if( !payload.id ) {
      throw new Error('Cannot set data without an id');
    }
    if( !payload.state ) {
      if( payload.error !== undefined ) payload.state = STATES.ERROR;
      else if( payload.request !== undefined ) payload.state = STATES.LOADING;
      else if( payload.payload !== undefined ) payload.state = STATES.LOADED;
      else throw new Error('No state provided, cannot be inferred from payload');
    }
    if( !store ) {
      throw new Error('Cannot set data without a store');
    }

    store.set(payload.id, payload);
    if( !eventName ) {
      eventName = store.name.replace(/[\s\._]/g, '-').toLowerCase() + '-update';
    }

    this.emit(eventName, payload);
  }

  /**
   * @description Emits an event on the global EventBus. The event is sent asynchronously, after the current code finishes.
   * @param {String} event - The event name.
   * @param {Object} payload - The event payload.
   * @example
   * this.emit(this.events.SELECTED_UPDATE, this.data.selected);
   */
  emit(event, payload) {
    // make events async
    setTimeout(() => {
      EventBus.emit(event, payload);
    }, 0);
  }

  /**
   * @description Checks whether two entries differ, comparing them deeply rather than by reference.
   * Use it to skip emitting an event when nothing changed.
   * @param {Object} currentState - The current entry.
   * @param {Object} newState - The new entry.
   * @returns {Boolean} True if they differ.
   * @example
   * if ( !this.stateChanged(this.data.selected, entry) ) return;
   */
  stateChanged(currentState, newState) {
    if( !currentState && newState ) return true;
    if( currentState && !newState ) return true;
    if( !currentState && !newState ) return false;
    if( currentState.state !== newState.state ) return true;
    return !deepEqual(currentState, newState);
  }
}

export {BaseStore};