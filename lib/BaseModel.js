import EventBus from './EventBus.js';
import Registry from './Registry.js';
import { getLogger } from './logger.js';

/**
 * @class BaseModel
 * @description The base class for an app's models. A model is the public face of a kind of data: elements and other models
 * call its methods, and it uses its service to make requests and its store to hold the results.
 *
 * Extend it, set this.store and this.service in the constructor, and register the model by name. Export a single
 * instance. Elements then get the model with LitCorkUtils' _injectModel(), which also calls the element's handlers for
 * the store's events.
 *
 * The CLI makes a model, service and store to start from: cork-app-utils model <Name>.
 * @property {Object} store - The model's store, a BaseStore. Its events are bound to elements that inject the model.
 * @property {Object} service - The model's service, a BaseService.
 * @property {Object} events - Optional events the model itself emits, as { KEY: 'event-name' }. Bound to elements like the
 * store's.
 * @example <caption>A model</caption>
 * import { BaseModel } from '@ucd-lib/cork-app-utils';
 * import BookService from '../services/BookService.js';
 * import BookStore from '../stores/BookStore.js';
 *
 * class BookModel extends BaseModel {
 *
 *   constructor() {
 *     super();
 *
 *     this.store = BookStore;
 *     this.service = BookService;
 *
 *     this.register('BookModel');
 *   }
 *
 *   // resolves with the store entry: { id, state, payload, error }
 *   async get(id) {
 *     return this.service.get(id);
 *   }
 * 
 *   async query(q){
 *    return this.service.query(q);
 *   }
 * }
 *
 * const model = new BookModel();
 * export default model;
 *
 * @example <caption>Loading the models</caption>
 * // models/index.js: import every model, then call Registry.ready()
 * import { Registry } from '@ucd-lib/cork-app-utils';
 *
 * import BookModel from './BookModel.js';
 * import AuthorModel from './AuthorModel.js';
 *
 * // runs each model's inject() calls, so models can use each other
 * Registry.ready();
 *
 * export { BookModel, AuthorModel };
 *
 * @example <caption>Clearing cached data after a change</caption>
 * import { BaseModel, clearCache } from '@ucd-lib/cork-app-utils';
 *
 * class BookModel extends BaseModel {
 *
 *   async update(data) {
 *     const res = await this.service.update(data);
 *     if ( res.state === this.store.STATE.LOADED ) {
 *       // clear just this model's store
 *       clearCache({ target: [{ model: 'BookModel' }] });
 * 
 *       // or clear all stores
 *       clearCache();
 *     }
 *     return res;
 *   }
 * }
 *
 * @example <caption>Using another model</caption>
 * class BookModel extends BaseModel {
 *
 *   constructor() {
 *     super();
 *     this.register('BookModel');
 *
 *     // sets this.AuthModel once Registry.ready() is called
 *     this.inject('AuthModel');
 *   }
 *
 *   async get(id) {
 *     if ( !this.AuthModel.isSignedIn() ) return null;
 *     return this.service.get(id);
 *   }
 * }
 */
class BaseModel {

  /**
   * @description The global EventBus.
   * @returns {Object}
   */
  get EventBus() {
    return EventBus;
  }

  /**
   * @description The global Registry.
   * @returns {Object}
   */
  get Registry() {
    return Registry;
  }

  /**
   * @description Creates the model's logger. Call it in the constructor to use a name other than the class name;
   * otherwise it's called with no name the first time this.logger is used.
   * @protected
   * @param {String} name - Logger name. Default: the class name.
   * @example
   * constructor() {
   *   super();
   *   this._initLogger('example-model');
   * }
   */
  _initLogger(name) {
    if( this._logger ) return;
    if (!name) name = this.constructor.name;
    this._logger = getLogger(name);
  }

  /**
   * @description The model's logger (see getLogger), named after the class unless _initLogger() was given a name.
   * @returns {Object} A logger, with debug(), info(), warn() and error() methods.
   * @example
   * this.logger.debug('Fetching book', id);
   */
  get logger() {
    this._initLogger();
    return this._logger;
  }

  /**
   * @description Registers the model with the global Registry, so elements and other models can get it by name.
   * Call it in the constructor. Always pass the name: class names can be changed by minifiers.
   * @param {String} name - The model name, usually the class name, e.g. 'BookModel'.
   * @example
   * this.register('BookModel');
   */
  register(name) {
    if( !name ) {
      console.warn('Name not passed to register().  This will fail in IE, cause, you know, IE.')
    }

    var className = name || this.__proto__.constructor.name;
    Registry.registerModel(className, this);
  }

  /**
   * @description Adds other models to this one, by name, as this[name]. They're set when Registry.ready() is called,
   * which avoids circular imports between models. So call it in the constructor, before Registry.ready().
   * @param {...String} names - Model names.
   * @example
   * constructor() {
   *   super();
   *   this.register('BookModel');
   *   this.inject('AuthModel', 'AppStateModel');
   * }
   *
   * async save(data) {
   *   const res = await this.service.save(data);
   *   if ( res.state === 'loaded' ) this.AppStateModel.setLocation(`/book/${res.payload.id}`);
   *   return res;
   * }
   */
  inject(...names) {
    this.Registry.addInjectHandler(() => {
      names.forEach(name => {
        this[name] = Registry.getModel(name);
      });
    });
  }

  /**
   * @description Emits an event on the global EventBus. The event is sent asynchronously, after the current code finishes.
   * @param {String} event - The event name.
   * @param {Object} payload - The event payload.
   * @example
   * this.emit('selection-change', { ids: this.selected });
   */
  emit(event, payload) {
    // make events async
    setTimeout(() => {
      EventBus.emit(event, payload);
    }, 0);
  }
}

export {BaseModel};