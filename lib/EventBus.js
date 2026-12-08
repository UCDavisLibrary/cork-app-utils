import {EventEmitter} from 'events';
import { getGlobal, setGlobal } from './globals.js';

/**
 * @class EventBus
 * @description The class of the global event bus: an EventEmitter (from the events package) with a high listener limit.
 * The limit is 10000, or window.EVENT_BUS_MAX_LISTENERS if it's set.
 */
class EventBus extends EventEmitter {

  constructor() {
    super();

    let maxListeners = 10000;
    if( typeof window !== 'undefined' ) {
      if( window.EVENT_BUS_MAX_LISTENERS ) {
        maxListeners = window.EVENT_BUS_MAX_LISTENERS;
      }
    }

    // setup event bus listeners.
    this.setMaxListeners(maxListeners);
  }
}

/**
 * @const EventBus
 * @description The global event bus: a single EventEmitter shared by all models, stores and elements, and by every copy of
 * cork-app-utils on the page (it's kept on window._corkAppUtils.EventBus).
 *
 * Stores emit their events on it when their data changes, and LitCorkUtils calls an element's matching _on<EventName>
 * method. So most apps don't use the bus directly. Use it for app-wide events that don't belong to a store.
 *
 * It has the EventEmitter methods: on(), once(), emit(), removeListener() and listenerCount().
 * BaseModel, BaseStore and LitCorkUtils also have an emit() method that emits on it.
 * @example <caption>Listening outside an element</caption>
 * import { EventBus } from '@ucd-lib/cork-app-utils';
 *
 * const onUpdate = e => console.log(e.state, e.payload);
 * EventBus.on('doc-get-update', onUpdate);
 *
 * // stop listening
 * EventBus.removeListener('doc-get-update', onUpdate);
 *
 * @example <caption>An app-wide event</caption>
 * import { EventBus } from '@ucd-lib/cork-app-utils';
 *
 * EventBus.emit('user-signed-out', { reason: 'timeout' });
 *
 * // in a LitCorkUtils element, an entry in this.bind calls a method on the event
 * this.bind = { 'user-signed-out': '_onUserSignedOut' };
 *
 * @example <caption>Listening from a Lit controller</caption>
 * // controllers/BookController.js: gets a book for its host, and keeps it up to date from BookModel's 'book-get-update' event
 * import { EventBus, Registry } from '@ucd-lib/cork-app-utils';
 *
 * export default class BookController {
 *
 *   constructor(host) {
 *     this.host = host;
 *     this.bookId = null;
 *     this.book = null;
 *     this._onBookGetUpdate = this._onBookGetUpdate.bind(this);
 *     host.addController(this);
 *   }
 *
 *   // listen only while the host is in the page
 *   hostConnected() {
 *     EventBus.on('book-get-update', this._onBookGetUpdate);
 *   }
 *
 *   hostDisconnected() {
 *     EventBus.removeListener('book-get-update', this._onBookGetUpdate);
 *   }
 *
 *   // gets the book. A cached book fires no event, so the result is used too
 *   async get(bookId) {
 *     this.bookId = bookId;
 *     this.book = null;
 *     const res = await Registry.getModel('BookModel').get(bookId);
 *     this._onBookGetUpdate(res);
 *   }
 *
 *   _onBookGetUpdate(e) {
 *     if ( e.id !== this.bookId || e.state !== 'loaded' ) return;
 *     this.book = e.payload;
 *     this.host.requestUpdate();
 *   }
 * }
 *
 * // in a Lit element
 * import BookController from './controllers/BookController.js';
 *
 * constructor() {
 *   super();
 *   this.ctl = { book: new BookController(this) };
 * }
 *
 * willUpdate(props) {
 *   if ( props.has('bookId') ) this.ctl.book.get(this.bookId);
 * }
 *
 * render() {
 *   return html`<h2>${this.ctl.book.book?.title}</h2>`;
 * }
 *
 * @example <caption>Raise the listener limit</caption>
 * // before cork-app-utils is imported
 * window.EVENT_BUS_MAX_LISTENERS = 20000;
 */
let eventBus = getGlobal('EventBus');
if( !eventBus ) {
  eventBus = new EventBus();
  setGlobal('EventBus', eventBus);
}

export default eventBus;