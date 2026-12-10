import RequestTracker from './RequestTracker.js';

/**
 * @class BaseService
 * @description The base class for an app's services. A service makes a model's requests with request(), a wrapper around
 * fetch that keeps the store up to date as the request goes: loading, then loaded or error.
 *
 * Extend it, set this.store in the constructor, and export a single instance. Service methods usually return the store
 * entry, so the model and elements can check its state rather than handle errors themselves.
 * @property {Object} store - The service's store, a BaseStore. Setting it calls the store's init().
 * @property {String} rootUrl - The page's origin, e.g. 'https://example.com'. An empty string outside the browser.
 * @property {Object} ERROR_MESSAGES - The message on each kind of request error: REQUEST (fetch failed), STATUS_CODE
 * (not 2xx), JSON (the response wasn't valid JSON) and APPLICATION_ERROR (the JSON response had an error field).
 * @example <caption>A service</caption>
 * import { BaseService } from '@ucd-lib/cork-app-utils';
 * import BookStore from '../stores/BookStore.js';
 *
 * class BookService extends BaseService {
 *
 *   constructor() {
 *     super();
 *     this.store = BookStore;
 *   }
 *
 *   async get(id) {
 *     const store = this.store.data.get;
 *
 *     // waits for a request already in progress for this id, instead of making another
 *     await this.checkRequesting(
 *       id, store,
 *       () => this.request({
 *         url: `/api/book/${id}`,
 *         // returns the cached entry if there is one
 *         checkCached: () => store.get(id),
 *         // sets the entry as loading, then loaded or error
 *         onUpdate: resp => this.store.set({ ...resp, id }, store)
 *       })
 *     );
 *
 *     return store.get(id);
 *   }
 * }
 *
 * const service = new BookService();
 * export default service;
 *
 * @example <caption>An id from several parameters, with PayloadUtils</caption>
 * import { BaseService, PayloadUtils } from '@ucd-lib/cork-app-utils';
 *
 * const payload = new PayloadUtils({ idParts: ['q', 'page'] });
 *
 * class BookService extends BaseService {
 *
 *   async search(q, page=1) {
 *     const ido = { q, page };
 *     const id = payload.getKey(ido);
 *     const store = this.store.data.search;
 *
 *     await this.checkRequesting(
 *       id, store,
 *       () => this.request({
 *         url: '/api/search',
 *         qs: ido,
 *         checkCached: () => store.get(id),
 *         onUpdate: resp => this.store.set(payload.generate(ido, resp), store)
 *       })
 *     );
 *
 *     return store.get(id);
 *   }
 * }
 *
 * @example <caption>An id from a large object, with digest</caption>
 * import { BaseService, digest } from '@ucd-lib/cork-app-utils';
 *
 * class BookService extends BaseService {
 *
 *   // query is an object of any size, e.g. { title: 'Right Ho, Jeeves', filters: { year: [1930, 1940] }, sort: 'title' }
 *   async query(query={}) {
 *     const id = await digest(query);
 *     const store = this.store.data.query;
 *
 *     await this.checkRequesting(
 *       id, store,
 *       () => this.request({
 *         url: '/api/book/query',
 *         fetchOptions: { method: 'POST', body: query },
 *         json: true,
 *         checkCached: () => store.get(id),
 *         onUpdate: resp => this.store.set({ ...resp, id }, store)
 *       })
 *     );
 *
 *     return store.get(id);
 *   }
 * }
 *
 * @example <caption>Sending JSON</caption>
 * async update(book) {
 *   const id = book.id;
 *   const store = this.store.data.update;
 *
 *   await this.request({
 *     url: `/api/book/${id}`,
 *     fetchOptions: { method: 'PUT', body: book },
 *     json: true,
 *     onUpdate: resp => this.store.set({ ...resp, id }, store)
 *   });
 *
 *   return store.get(id);
 * }
 *
 * @example <caption>An auth header on every request by extending the base service</caption>
 * // auth/keycloak.js: the app's Keycloak client. Call keycloak.init() when the app starts
 * import Keycloak from 'keycloak-js';
 *
 * const keycloak = new Keycloak({
 *   url: 'https://auth.example.edu',
 *   realm: 'my-realm',
 *   clientId: 'my-app'
 * });
 *
 * export default keycloak;
 *
 * // services/BaseService.js: the app's own base service, which its services extend instead
 * import { BaseService as CorkBaseService } from '@ucd-lib/cork-app-utils';
 * import keycloak from '../auth/keycloak.js';
 *
 * export default class BaseService extends CorkBaseService {
 *
 *   // adds the signed-in user's access token, refreshed if it expires within 10 seconds
 *   async request(options) {
 *     if ( keycloak.authenticated ) {
 *       if ( !options.fetchOptions ) options.fetchOptions = {};
 *       if ( !options.fetchOptions.headers ) options.fetchOptions.headers = {};
 *       try {
 *         await keycloak.updateToken(10);
 *         options.fetchOptions.headers.Authorization = `Bearer ${keycloak.token}`;
 *       } catch (error) {
 *         // the token couldn't be refreshed: the request is sent without it
 *       }
 *     }
 *
 *     return super.request(options);
 *   }
 * }
 *
 * // services/BookService.js
 * import BaseService from './BaseService.js';
 * import BookStore from '../stores/BookStore.js';
 *
 * class BookService extends BaseService {
 *   constructor() {
 *     super();
 *     this.store = BookStore;
 *   }
 * }
 */
class BaseService {

  constructor() {
    this.rootUrl = '';
    if( typeof window !== 'undefined' ) {
      this.rootUrl = window.location.protocol+'//'+window.location.host;
    }

    this.ERROR_MESSAGES = {
      REQUEST : 'Request Error',
      STATUS_CODE : 'Invalid status code',
      JSON : 'Invalid JSON response',
      APPLICATION_ERROR : 'Application Error'
    }
  }

  /**
   * @description Sets the service's store, and calls the store's init(), which adds its LruStore events.
   * @param {Object} store - A BaseStore.
   */
  set store(store) {
    this._store = store;
    store.init();
  }

  /**
   * @description The service's store.
   * @returns {Object} A BaseStore.
   */
  get store() {
    return this._store;
  }

  /**
   * @description Makes a fetch request, and reports its progress through callbacks, usually to set the store entry.
   * The returned promise never rejects: check the result for an error field.
   *
   * By default, cookies are sent (credentials: 'include'), and a response with a JSON content type is parsed.
   * A response is an error if fetch fails, the status isn't 2xx, the JSON is invalid or null, or the JSON has an error field.
   *
   * Each request is counted by RequestTracker until it ends, so code can wait for all of the app's requests (cache hits
   * aren't counted).
   * @param {Object} options - Request options.
   * @param {String} options.url - The URL.
   * @param {Object} options.fetchOptions - fetch options, e.g. method, body and headers. Default credentials: 'include'.
   * @param {Object} options.qs - Query string parameters, added to the URL.
   * @param {Boolean} options.json - Sends fetchOptions.body as JSON: stringifies it and sets the Content-Type header.
   * @param {Boolean} options.parseResponseJson - true parses the response as JSON whatever its content type. false returns
   * the text whatever its content type. Default: parse when the content type is JSON.
   * @param {Function} options.checkCached - Returns the cached store entry, if any. A loaded entry is returned instead of
   * making the request, and a loading entry's request promise.
   * @param {Object} options.store - The store, for checkCached's state checks. Default: this.store.
   * @param {Function} options.onUpdate - Called with { request } when the request starts, then { payload } or { error }.
   * Pass the result to the store's set(), which works out the state from it.
   * @param {Function} options.onLoading - Called with the request promise when it starts.
   * @param {Function} options.onLoad - Called with { response, body } on success.
   * @param {Function} options.onError - Called with the error object on failure.
   * @returns {Promise<Object>} On success, { response, body }. On failure, an error object:
   * { error: true, message, response, details, payload }, where payload is the response body, if there is one.
   * If checkCached found an entry, the loaded entry, or the loading entry's request.
   * @example <caption>Keeping the store up to date</caption>
   * await this.request({
   *   url: `/api/book/${id}`,
   *   checkCached: () => store.get(id),
   *   onUpdate: resp => this.store.set({ ...resp, id }, store)
   * });
   *
   * @example <caption>Separate callbacks</caption>
   * // for stores with a method for each state. See BaseStore's "Custom state handling" example
   * await this.request({
   *   url: `/api/book/${id}`,
   *   onLoading: request => this.store.setBookLoading(id, request),
   *   onLoad: result => this.store.setBookLoaded(id, result.body),
   *   onError: e => this.store.setBookError(id, e)
   * });
   *
   * @example <caption>Using the result directly</caption>
   * // the service still needs a store (this.store), even if no callback uses it
   * const res = await this.request({ url: '/api/ping' });
   * if ( res.error ) console.warn(res.message, res.response?.status);
   * else console.log(res.body);
   *
   * @example <caption>Posting JSON with a query string</caption>
   * await this.request({
   *   url: '/api/book',
   *   qs: { notify: true },
   *   fetchOptions: { method: 'POST', body: { title: 'New book' } },
   *   json: true,
   *   onUpdate: resp => this.store.set({ ...resp, id: 'new' }, this.store.data.create)
   * });
   */
  async request(options) {
    // inject class store if none provided
    if( !options.store ) {
      if( this.store ) options.store = this.store;
      else return console.error(new Error('No store provided'));
    }

    // default to include all cookies
    if( !options.fetchOptions ) options.fetchOptions = {};
    if( !options.fetchOptions.credentials ) {
      options.fetchOptions.credentials = 'include';
    }

    // if json flag, stringify body, set content type
    if( options.json && 
        options.fetchOptions &&
        options.fetchOptions.body &&
        typeof options.fetchOptions.body === 'object') {
  
      options.fetchOptions.body = JSON.stringify(options.fetchOptions.body);
      if( !options.fetchOptions.headers ) options.fetchOptions.headers = {};
      options.fetchOptions.headers['Content-Type'] = 'application/json'
    }

    // append query string url
    if( options.qs ) {
      let qs = [];
      for( var key in options.qs) {
        qs.push(`${key}=${encodeURIComponent(options.qs[key])}`);
      }
      options.url += '?'+qs.join('&');
    }

    if( options.checkCached  ) {
      // return object if loaded
      var cachedObject = options.checkCached();

      if( this.isLoaded(cachedObject) ) {
        return cachedObject;
      
      // return stored promise if loading
      } else if( this.isLoading(cachedObject) ) {
        if( !cachedObject.request ) {
          throw new Error('checkCached set but no request object found', cachedObject)
        }
        return cachedObject.request;
      }
    }

    let promise = this._request(options);
    // counted until it ends, for RequestTracker.whenIdle()
    RequestTracker.add(promise);
    if( options.onLoading ) options.onLoading(promise);
    if( options.onUpdate ) options.onUpdate({request: promise});

    return await promise;
  }

  /**
   * @description Makes the fetch request for request(), parses the response, and calls the callbacks.
   * @private
   * @param {Object} options - request()'s options.
   * @returns {Promise<Object>} Resolves with { response, body }, or an error object (see _handleError). Never rejects.
   */
  _request(options) {
    if( !options.fetchOptions ) {
      options.fetchOptions = {};
    }

    return new Promise(async (resolve, reject) => {
      var response = null;

      try {
        response = await fetch(options.url, options.fetchOptions)
      } catch(e) {
        return this._handleError(
          options, resolve,
          { 
            error: true, 
            details: e, 
            response,
            message: this.ERROR_MESSAGES.REQUEST
          }
        );
      }

      if( response.status < 200 || response.status > 299 ) {
        return this._handleError(
          options, resolve,
          { 
            error: true, 
            response: response, 
            message: this.ERROR_MESSAGES.STATUS_CODE
          }
        );
      }

      const isJson = response.headers.has('Content-Type') && response.headers.get('Content-Type').match(/application\/json/i);
      if( (isJson || options.parseResponseJson ) && options.parseResponseJson !== false ) {
        
        var body = null;
        try {
          body = await response.text();
          body = JSON.parse(body);
        } catch(e) {
          return this._handleError(
            options, resolve,
            { 
              error: true, 
              details: e,
              response: response,
              message: this.ERROR_MESSAGES.JSON
            }
          );
        }

        // you can get a null body from response.json();
        if( body === null ) {
          body = {
            error: true,
            message: 'null body response from service'
          };
        }

        if( body.error ) {
          return this._handleError(
            options, resolve,
            { 
              error: true, 
              details: body,
              response : response,
              message: this.ERROR_MESSAGES.APPLICATION_ERROR
            }
          );
        }
      } else {
        body = await response.text();
      }

      if( options.onLoad ) options.onLoad({response, body});
      if( options.onUpdate ) options.onUpdate({payload: body});
      resolve({response, body});
    });
  }

  /**
   * @description Adds the response body to an error as its payload (parsed if it's JSON), calls the onError and onUpdate
   * callbacks, and resolves the request with the error.
   * @private
   * @param {Object} options - request()'s options.
   * @param {Function} resolve - The request promise's resolve function.
   * @param {Object} error - { error: true, message, response, details }.
   * @returns {Promise<void>}
   */
  async _handleError(options, resolve, error) {
    if( error.response && !error.payload ) {
      try {
        error.payload = await error.response.text();
        if( error.response.headers.has('Content-Type') && 
          error.response.headers.get('Content-Type').match(/application\/json/i) ) {
          try {
            error.payload = JSON.parse(error.payload);
          } catch(e) {}
        }
      } catch(e) {}
    }

    if( options.onError ) options.onError(error);
    if( options.onUpdate ) options.onUpdate({error});
    resolve(error);
  }

  /**
   * @description Checks whether a store entry exists and is loaded.
   * @param {Object} object - A store entry.
   * @returns {Boolean} Undefined, with a console warning, if the service has no store.
   * @example
   * const entry = this.store.data.get.get(id);
   * if ( this.isLoaded(entry) ) return entry;
   */
  isLoaded(object) {
    if( !this.store ) {
      return console.warn('Checking LOADED state but no store set for service');
    }

    if( object && object.state === this.store.STATE.LOADED ) {
      return true;
    }
    return false;
  }

  /**
   * @description Checks whether a store entry exists and is loading.
   * @param {Object} object - A store entry.
   * @returns {Boolean} Undefined, with a console warning, if the service has no store.
   * @example
   * const entry = this.store.data.get.get(id);
   * if ( this.isLoading(entry) ) await entry.request;
   */
  isLoading(object) {
    if( !this.store ) {
      return console.warn('Checking LOADED state but no store set for service');
    }
    
    if( object && object.state === this.store.STATE.LOADING ) {
      return true;
    }
    return false;
  }

  /**
   * @description Waits for an entry's request if it's already loading; otherwise calls the request function. This stops two
   * callers making the same request at once. Afterwards, read the entry from the store.
   * @param {String} id - The entry's id.
   * @param {LruStore} store - The LruStore the entry is in.
   * @param {Function} request - Makes the request, e.g. () => this.request({...}).
   * @returns {Promise<void>}
   * @example
   * await this.checkRequesting(
   *   id, store,
   *   () => this.request({
   *     url: `/api/book/${id}`,
   *     checkCached: () => store.get(id),
   *     onUpdate: resp => this.store.set({ ...resp, id }, store)
   *   })
   * );
   * return store.get(id);
   */
  async checkRequesting(id, store, request) {
    let item = store.get(id);

    if( this.isLoading(item) ) {
      await item.request;
    } else {
      await request();
    }
  }

}

export {BaseService};