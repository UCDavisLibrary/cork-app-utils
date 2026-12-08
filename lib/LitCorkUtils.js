import EventBus from './EventBus.js';
import Registry from './Registry.js';
import { getLogger } from './logger.js';

/**
 * @function LitCorkUtils
 * @description A Lit element class mixin that connects an element to the cork-app-utils global data flow and notification system.
 * 
 * Extend this class and call _injectModel() in the constructor to add a model and its callbacks to the element.
 * The callbacks are named after the store's events, e.g. 'book-get-update' calls _onBookGetUpdate(e). Handlers are attached when the element connects, and removed when it disconnects.
 *
 * @param {Class} subclass - LitElement, or a class that extends it.
 * @returns {Class} The class, with the mixin.
 * @property {Boolean} listening - Whether the element's handlers run. Default: true. Turn it off for an element that's
 * hidden, e.g. a page that isn't showing, so it doesn't update while out of view.
 * @example <caption>An element that shows a model's data</caption>
 * import { LitElement } from 'lit';
 * import { Mixin, LitCorkUtils } from '@ucd-lib/cork-app-utils';
 * import { render } from './book-detail.tpl.js';
 *
 * export default class BookDetail extends Mixin(LitElement)
 *   .with(LitCorkUtils) {
 *
 *   static get properties() {
 *     return {
 *       bookId: { type: String, attribute: 'book-id' },
 *       book: { state: true },
 *       loading: { state: true }
 *     };
 *   }
 *
 *   constructor() {
 *     super();
 *     this.render = render.bind(this);
 *     this._injectModel('BookModel');
 *   }
 *
 *   willUpdate(props) {
 *     if ( props.has('bookId') && this.bookId ) this.BookModel.get(this.bookId);
 *   }
 *
 *   // called for the store's 'book-get-update' event (LruStore name 'book.get')
 *   _onBookGetUpdate(e) {
 *     if ( e.id !== this.bookId ) return;
 *     this.loading = e.state === 'loading';
 *     if ( e.state === 'loaded' ) this.book = e.payload;
 *     if ( e.state === 'error' ) this.logger.error('Could not load book', e.error);
 *   }
 * }
 *
 * customElements.define('book-detail', BookDetail);
 *
 * @example <caption>Using the result instead of an event</caption>
 * // Since a cached event doesn't fire, it is sometimes necessary to use the result of a model call instead of an event.
 * async _load() {
 *   const res = await this.BookModel.get(this.bookId);
 *   if ( res.state === 'loaded' ) this.book = res.payload;
 * }
 *
 * @example <caption>Several models</caption>
 * constructor() {
 *   super();
 *   this._injectModel('BookModel', 'AppStateModel');
 * }
 *
 * // cork-app-state's AppStateModel emits 'app-state-update'
 * _onAppStateUpdate(e) {
 *   this.bookId = e.location.path[1];
 * }
 *
 * @example <caption>Stop handling events while hidden</caption>
 * <book-detail book-id="123" .listening=${this.page === 'book'}></book-detail>
 */
const LitCorkUtils = subclass =>
  class EventMixin extends subclass {

    static get properties() {
      return {
        // Whether the element's event handlers run. See the mixin's docs
        listening : {
          type : Boolean
        }
      }
    }
    
    /**
     * @description Adds event bindings: { 'event-name': 'methodName' }. They're merged with the existing ones, including those
     * _injectModel() adds. Set them in the constructor, since they're attached when the element connects.
     * @param {Object} value - Event names and the method each calls.
     * @example
     * this.bind = { 'user-signed-out': '_onSignOut' };
     */
    set bind(value) {
      this._bind = Object.assign(this.bind, value)
    }

    /**
     * @description The element's event bindings: { 'event-name': 'methodName' }.
     * @returns {Object}
     */
    get bind() {
      if( !this._bind ) this._bind = {};
      return this._bind;
    }
    
    constructor() {
      super();

      // initialize handlers
      this.bind = {};
      
      // actual function called by handler
      this._eb_handlers = {};

      // have we initialized the handlers?
      this._eb_handlersSet = false;
      
      // do we want to detach listeners when element is detached
      // (prevent memory leaks)
      this._eb_unregisterOnDetach = true;

      this._debounce_handlers = {};

      this.listening = true;
    }
    
    /**
     * @description Lit lifecycle method. Attaches the event handlers.
     */
    connectedCallback() {
      super.connectedCallback();
      this._eb_init();
    }

    /**
     * @description Creates the element's logger. Call it in the constructor to use a name other than the element name;
     * otherwise it's called with no name the first time this.logger is used.
     * @protected
     * @param {String} name - Logger name. Default: the element name, e.g. 'book-detail'.
     * @example
     * constructor() {
     *   super();
     *   this._initLogger('book-viewer');
     * }
     */
    _initLogger(name) {
      if( this._logger ) return;
      if( !name ) name = this.nodeName.toLowerCase();
      this._logger = getLogger(name);
    }

    /**
     * @description The element's logger (see getLogger), named after the element unless _initLogger() was given a name.
     * @returns {Object} A logger, with debug(), info(), warn() and error() methods.
     * @example
     * this.logger.debug('Showing book', this.bookId);
     */
    get logger() {
      this._initLogger();
      return this._logger;
    } 
    
    /**
     * @description Attaches a handler for each entry in this.bind, with _eb_init_fn(). Logs a warning for a missing method.
     * @private
     */
    _eb_init() {
      if( this._eb_handlersSet ) return;
      this._eb_handlersSet = true;

      this.logger.debug(this.nodeName, 'ready and connected to DOM, attaching event listeners', this.bind);
      
      for( var key in this.bind ) {
        if( !this[this.bind[key]] ) {
          this.logger.warn(`${this.nodeName} could not bind event ${key} to ${this.bind[key]}`);
          continue;
        }
        this._eb_init_fn(key);
      }
    }
    
    /**
     * @description Attaches the method this.bind maps an event to as an EventBus listener, which runs only while listening.
     * @private
     * @param {String} eventName - The event name.
     */
    _eb_init_fn(eventName) {
      this[this.bind[eventName]] = this[this.bind[eventName]].bind(this);

      this._eb_handlers[eventName] = (...args) => {
        // if we are not listening, quit
        if( !this.listening ) {
          this.logger.debug(this.nodeName, 'ignoring', eventName, 'event, element not listening');
          return;
        }

        this.logger.debug(this.nodeName, 'received event', eventName, ', triggering function:', this.bind[eventName]);

        this[this.bind[eventName]].apply(this, args);
      }

      // actually wire up event 
      EventBus.on(eventName, this._eb_handlers[eventName]);
    }
    
    /**
     * @description Lit lifecycle method. Removes the event handlers, to prevent memory leaks.
     */
    disconnectedCallback() {
      super.disconnectedCallback();

      this.logger.debug(this.nodeName, 'disconnected from DOM, removing event listeners');
      
      if( !this._eb_unregisterOnDetach ) return;
      if( !this._eb_handlersSet ) return;

      this._eb_handlersSet = false;
      
      for( var key in this.bind ) {
        if( !this[this.bind[key]] ) continue;
        
        // do a little verification that listener was actually detached
        let count = EventBus.listenerCount(key);

        EventBus.removeListener(key, this._eb_handlers[key]);

        if( EventBus.listenerCount(key) !== count-1 ) {
          this.logger.warn(this.nodeName, 'On element detach, failed to remove event listener for: ', key);
        }


        this.logger.debug(this.nodeName, 'removing event listener for:', key);
      }
    }
    
    /**
     * @description Gets the global EventBus. Rarely needed: use this.bind and emit() instead.
     * Note that it's a method, unlike BaseModel's EventBus getter.
     * @returns {Object} The EventBus.
     */
    EventBus() {
      return EventBus;
    }
    
    /**
     * @description Adds models to the element, by their registered names: _injectModel('BookModel') sets
     * this.BookModel. Also binds the model's and its store's events to the element's methods named after them:
     * 'my-cool-event' calls _onMyCoolEvent(e), if the element has it. Handlers only run while listening is true.
     *
     * Call it in the constructor, since events are attached when the element connects. Throws an error if a model isn't
     * registered.
     * @protected
     * @param {...(String|Object)} names - Model names. A model object can be given instead, to bind its events without
     * setting a property.
     * @example
     * constructor() {
     *   super();
     *   this._injectModel('BookModel', 'AppStateModel');
     * }
     *
     * // the store's LruStore 'book.get' emits 'book-get-update'
     * _onBookGetUpdate(e) {
     *   if ( e.state === 'loaded' ) this.book = e.payload;
     * }
     */
    _injectModel(...names) {
      names.forEach(name => {
        if( typeof name === 'string' ) this._injectModelStr(name);
        else this._bindModelObj(name);
      });
    }

    /**
     * @description Sets this[name] to the registered model, and binds its events.
     * @private
     * @param {String} name - The model name.
     */
    _injectModelStr(name) {
      this[name] = Registry.getModel(name);
      this._bindModelObj(this[name]);
    }

    /**
     * @description Binds a model's events, and its store's, to the element's matching methods.
     * @private
     * @param {Object} model - The model.
     */
    _bindModelObj(model) {
      // wire up any events from injected model
      if( model.events ) {
        this._registerModelEvents(model.events);
      }

      // wire up any events from injected models store
      if( model.store && model.store.events ) {
        this._registerModelEvents(model.store.events);
      }
    }
    
    /**
     * @description Adds an entry to this.bind for each event the element has a method for (see _getMethodNameFromEvent).
     * @private
     * @param {Object} events - A model's or store's events: { KEY: 'event-name' }.
     */
    _registerModelEvents(events) {
      for( var key in events ) {
        var methodName = this._getMethodNameFromEvent(events[key]);
        
        // class did not define and event handler
        if( !this[methodName] ) {
          this.logger.debug(this.nodeName, 'auto-bind:', methodName+' -> '+events[key], false);
          continue;
        }

        this.logger.debug(this.nodeName, 'auto-bind:', methodName+' -> '+events[key], true);
        this.bind[events[key]] = methodName;
      }
    }
    
    /**
     * @description The handler method name for an event: 'my-cool-event' gives '_onMyCoolEvent'.
     * @private
     * @param {String} eventName - The event name.
     * @returns {String}
     */
    _getMethodNameFromEvent(eventName) {
      return '_on' + eventName
                      .split('-')
                      .map((part) => {
                        return part.charAt(0).toUpperCase() + part.slice(1)
                      })
                      .join('');
    
    }
    
    /**
     * @description Emits an event on the global EventBus, straight away (unlike a model's or store's emit()).
     * @param {String} event - The event name.
     * @param {Object} payload - The event payload.
     * @example
     * this.emit('book-selected', { id: this.bookId });
     */
    emit(event, payload) {
      EventBus.emit(event, payload);
    }
    
    /**
     * @description Dispatches a DOM CustomEvent from the element, which bubbles and crosses shadow DOM boundaries (composed).
     * @param {String} event - The event name.
     * @param {Object} payload - The event's detail. Default: {}.
     * @example
     * this.fire('book-detail-select', { id: this.bookId });
     *
     * // a parent element's template
     * html`<book-detail @book-detail-select=${e => this.select(e.detail.id)}></book-detail>`
     */
    fire(event, payload = {}) {
      this.dispatchEvent(
        new CustomEvent(
          event, 
          {
            detail: payload,
            bubbles: true, 
            composed: true
          }
        )
      );
    }

    /**
     * @description Lit lifecycle method. Calls _onListenUpdate() when listening changes.
     * @param {Map} changedProperties - The changed properties.
     */
    updated(changedProperties) {
      if( changedProperties.has('listening') ) this._onListenUpdate();
      super.updated(changedProperties);
    }
    
    /**
     * @description Called after listening changes. Does nothing by default: override it, e.g. to refresh data the element
     * missed while it wasn't listening.
     * @protected
     * @example
     * _onListenUpdate() {
     *   if ( this.listening && this.bookId ) this.BookModel.get(this.bookId);
     * }
     */
    _onListenUpdate() {
      // implement me
    }
    
  }

export default LitCorkUtils;