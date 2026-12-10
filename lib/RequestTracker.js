import { getGlobal, setGlobal } from './globals.js';

/**
 * @class RequestTracker
 * @description The class of the request tracker. See the exported RequestTracker instance.
 */
class RequestTracker {

  constructor() {
    this.count = 0;
    // called whenever count changes (see whenIdle)
    this._listeners = new Set();
  }

  /**
   * @description Counts a request until it settles. BaseService.request() calls it for every request it makes; cache hits
   * aren't counted. Call it for other requests that whenIdle() should wait for.
   * @param {Promise} promise - The request.
   * @returns {Promise} The same promise.
   * @example
   * RequestTracker.add(fetch('/api/books/right-ho-jeeves/cover'));
   */
  add(promise) {
    this.count++;
    this._notify();
    const settled = () => {
      this.count = Math.max(0, this.count - 1);
      this._notify();
    };
    Promise.resolve(promise).then(settled, settled);
    return promise;
  }

  /**
   * @description Waits until no requests have been in flight for a short quiet period, so a request that starts just after
   * another ends (e.g. a component that fetches after an await) is waited for too. Gives up after a timeout, e.g. when
   * unrelated requests, such as polling, keep it busy.
   * @param {Object} opts - Options.
   * @param {Number} opts.quiet - Milliseconds with no requests in flight before it counts as idle. Default: 50
   * @param {Number} opts.timeout - Milliseconds to wait at most. Default: 3000
   * @returns {Promise<Boolean>} true once idle, or false if it timed out.
   * @example
   * const idle = await RequestTracker.whenIdle();
   */
  whenIdle(opts={}) {
    const quiet = opts.quiet ?? 50;
    const timeout = opts.timeout ?? 3000;

    return new Promise(resolve => {
      let quietTimer = null;
      let done = false;

      const finish = idle => {
        if( done ) return;
        done = true;
        clearTimeout(quietTimer);
        clearTimeout(timeoutTimer);
        this._listeners.delete(onChange);
        resolve(idle);
      };

      // restart the quiet period whenever the count changes, and only run it while nothing is in flight
      const onChange = () => {
        clearTimeout(quietTimer);
        if( this.count === 0 ) {
          quietTimer = setTimeout(() => {
            if( this.count === 0 ) finish(true);
          }, quiet);
        }
      };

      const timeoutTimer = setTimeout(() => finish(false), timeout);
      this._listeners.add(onChange);
      onChange();
    });
  }

  /**
   * @description Tells whenIdle() waiters that the count changed.
   */
  _notify() {
    for( const listener of [...this._listeners] ) listener();
  }
}

/**
 * @const RequestTracker
 * @description Counts the requests in flight across the app: every request BaseService.request() makes, of every service.
 * Cache hits aren't counted, since nothing is fetched.
 *
 * Use it to act once a page's data has loaded, when several components each fetch their own, e.g. cork-app-state's
 * ScrollController.restore({ waitForRequests: true }).
 *
 * @property {Number} count - The requests in flight.
 * @example <caption>Waiting for a page's requests</caption>
 * import { RequestTracker } from '@ucd-lib/cork-app-utils';
 *
 * // e.g. in a page element, after its components have started loading their data
 * const idle = await RequestTracker.whenIdle();
 * if ( !idle ) this.logger.warn('Still loading after 3 seconds');
 *
 * @example <caption>A loading state</caption>
 * // count changes as requests start and end, e.g. to show a progress bar while anything is loading
 * const loading = RequestTracker.count > 0;
 *
 * @example <caption>Without importing it</caption>
 * // e.g. from a package that doesn't depend on cork-app-utils
 * const tracker = window._corkAppUtils?.RequestTracker;
 * if ( tracker ) await tracker.whenIdle();
 */
let tracker = getGlobal('RequestTracker');
if( !tracker ) {
  tracker = new RequestTracker();
  setGlobal('RequestTracker', tracker);
}

export default tracker;
