import { getGlobal, setGlobal } from './globals.js';
import { getLogger } from './logger.js';

const logger = getLogger('corkAppUtils.Registry');

/**
 * @class Registry
 * @description The class of the global model registry. See the exported Registry instance.
 */
class Registry {

  constructor() {
    this.models = {};
    this.onLoadHandlers = [];
    this.injectHandlers = [];
    this.isReady = false;
  }

  /**
   * @description Registers a function to call once all models are loaded, i.e. when ready() is called.
   * Called straight away if ready() already has been.
   * @param {Function} handler - Called with the Registry.
   * @example
   * Registry.addLoadHandler(() => {
   *   Registry.getModel('AuthModel').checkSession();
   * });
   */
  addLoadHandler(handler) {
    if( this.isReady === true ) {
      return handler();
    }
    this.onLoadHandlers.push(handler);
  }

  /**
   * @description Registers a function that injects models into a model, run by ready() before the load handlers.
   * BaseModel.inject() uses this. Throws an error if ready() has already been called.
   * @param {Function} handler - Called with the Registry.
   */
  addInjectHandler(handler) {
    if( this.isReady === true ) {
      throw new Error('addInjectHandler needs to be called before ready()');
    }
    this.injectHandlers.push(handler);
  }

  /**
   * @description Registers a model by name. Called by BaseModel.register(). Throws an error if the name is taken.
   * @param {String} name - The model name. Elements use it to inject the model.
   * @param {Object} model - The model.
   */
  registerModel(name, model) {
    if( this.models[name] ) {
      throw new Error(`A model has already been registered with name: ${name}`);
    }

    this.models[name] = model;
  }

  /**
   * @description Gets a registered model. Used by LitCorkUtils' _injectModel(), and by models that need another model
   * without importing it (avoiding circular imports). Throws an error if no model has the name.
   * @param {String} name - The model name.
   * @returns {Object} The model.
   * @example
   * const authModel = Registry.getModel('AuthModel');
   */
  getModel(name) {
    if( !this.models[name] ) {
      throw new Error(`No model has been registered with name: ${name}`);
    }

    return this.models[name];
  }

  /**
   * @description Call once all models are imported. Runs the inject handlers, so models get the models they asked for
   * with inject(), then the load handlers.
   * @example
   * import { Registry } from '@ucd-lib/cork-app-utils';
   * import './models/BookModel.js';
   * import './models/AuthModel.js';
   *
   * Registry.ready();
   */
  ready() {
    for( let handler of this.injectHandlers ) {
      handler(this);
    }

    this.isReady = true;
    for( let handler of this.onLoadHandlers ) {
      handler(this);
    }
  }
}

/**
 * @const Registry
 * @description The global model registry. Models add themselves with BaseModel.register(), and elements and other models
 * get them by name. It's shared by every copy of cork-app-utils on the page: it's kept on window._corkAppUtils.Registry, and
 * also on window._corkAppUtils.Registery, a deprecated misspelling, for code written before version 6.7.
 * @property {Object} models - Every registered model, by name.
 * @property {Boolean} isReady - Whether ready() has been called.
 * @example <caption>Load the models in your app's entry file</caption>
 * import { Registry } from '@ucd-lib/cork-app-utils';
 *
 * import BookModel from './models/BookModel.js';
 * import AuthModel from './models/AuthModel.js';
 *
 * // lets models inject each other (see BaseModel.inject)
 * Registry.ready();
 *
 * export { BookModel, AuthModel };
 *
 * @example <caption>Get a model by name</caption>
 * import { Registry } from '@ucd-lib/cork-app-utils';
 *
 * const model = Registry.getModel('BookModel');
 *
 * @example <caption>Run code once all models are loaded</caption>
 * Registry.addLoadHandler(() => {
 *   Registry.getModel('AuthModel').checkSession();
 * });
 *
 * @example <caption>Check for an optional model</caption>
 * // getModel() throws an error if the model isn't registered
 * const appState = Registry.models.AppStateModel;
 * if ( appState ) appState.setLocation('/search');
 *
 * @example <caption>From the window</caption>
 * // without importing cork-app-utils, e.g. in the browser console, or in code that can't depend on it
 * const registry = window._corkAppUtils?.Registry;
 * const book = await registry?.models.BookModel?.get('123');
 *
 * // versions before 6.7 only have the misspelled name, so check both if you don't know the version
 * const anyVersion = window._corkAppUtils?.Registry || window._corkAppUtils?.Registery;
 */
// An older copy of cork-app-utils on the page sets only Registery
let registry = getGlobal('Registry') || getGlobal('Registery');
if( !registry ) {
  registry = new Registry();
  logger.debug('Registry created');
} else {
  logger.debug('Registry already exists');
}
setGlobal('Registry', registry);
// Deprecated misspelling, kept so code that reads window._corkAppUtils.Registery still works
setGlobal('Registery', registry);

export default registry;