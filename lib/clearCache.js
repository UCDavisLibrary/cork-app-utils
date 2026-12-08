import Registry from './Registry.js';
import {BaseStore} from './BaseStore.js';
import LruStore from './lru-store.js';
import { getLogger } from './logger.js';

const logger = getLogger('corkAppUtils.clearCache');

/**
 * @function clearCache
 * @description Empties the LruStore caches in registered models' stores, so an http request is made again. Use it after a change
 * that makes cached data out of date, e.g. after a post/put/patch/delete.
 *
 * With no options, every LruStore in every model is cleared. Only LruStores in a model's store.data are cleared.
 * @param {Object} opts - Options.
 * @param {Array<{model: String, store: String}>} opts.target - The models to clear, by registered name. Give a store, by its
 * LruStore name, to clear only that one. When set, skipModels and skipStores are ignored.
 * @param {String[]} opts.skipModels - Models to leave alone, by registered name. Only used without target.
 * @param {String[]} opts.skipStores - LruStores to leave alone, by name. Only used without target.
 * @example <caption>Clear everything</caption>
 * import { clearCache } from '@ucd-lib/cork-app-utils';
 *
 * clearCache();
 *
 * @example <caption>Clear one model, or one of its stores</caption>
 * clearCache({ target: [{ model: 'BookModel' }] });
 * clearCache({ target: [{ model: 'BookModel', store: 'book.search' }] });
 *
 * @example <caption>Clear everything else</caption>
 * clearCache({ skipModels: ['AuthModel'], skipStores: ['book.get'] });
 *
 * @example <caption>After a save, in a model</caption>
 * async save(data) {
 *   const res = await this.service.save(data);
 *   if ( res.state === this.store.STATE.LOADED ) clearCache();
 *   return res;
 * }
 *
 * @example <caption>An app wrapper that always skips some models</caption>
 * // utils/clearCache.js
 * import { clearCache as corkClearCache } from '@ucd-lib/cork-app-utils';
 *
 * export default function clearCache(opts={}) {
 *   corkClearCache({ skipModels: ['AppStateModel', 'AuthModel'], ...opts });
 * }
 */
export default function clearCache(opts={}){

  if ( opts.target?.length ) {

    logger.info('Clearing cache for targeted models/stores', opts.target);
    for (const { model: modelName, store: storeName } of opts.target) {
      const model = Registry.models[modelName];
      if ( !model ) {
        logger.debug(`Model not found: ${modelName}`);
        continue;
      }
      if ( !model?.store || !(model.store instanceof BaseStore) ) {
        logger.debug(`No store found for model: ${modelName}`);
        continue;
      }
      if ( typeof model.store.data !== 'object' ) {
        logger.debug(`No data object found for model: ${modelName}`);
        continue;
      }
      for (const storeKey in model.store.data) {
        const store = model.store.data[storeKey];
        if ( !(store instanceof LruStore) ) {
          logger.debug(`Store ${storeKey} is not LruStore, skipping`);
          continue;
        }
        if ( storeName && store.name !== storeName  ) continue;
        
        store.purge();
        logger.debug(`Cleared LruStore: ${store.name} in ${modelName}`);
      }
    }
    return;
  }

  logger.info('Clearing cache for all LruStores');

  for (const modelName in Registry.models) {

    if ( opts.skipModels?.includes(modelName) ) {
      logger.debug(`Skipping model: ${modelName}`);
      continue;
    }

    logger.debug(`Clearing cache for model: ${modelName}`);

    const model = Registry.models[modelName];
    
    // bail if model.store is not BaseStore or subclass
    if ( !model.store || !(model.store instanceof BaseStore) ) {
      logger.debug(`No store found for model: ${modelName}`);
      continue;
    }

    // bail if model.store.data is not an object
    if ( typeof model.store.data !== 'object' ) {
      logger.debug(`No data object found for model: ${modelName}`);
      continue;
    }

    for (const storeKey in model.store.data) {
      const store = model.store.data[storeKey];
      
      // only clear LruStore instances
      if ( !(store instanceof LruStore) ) {
        logger.debug(`Store ${storeKey} is not LruStore, skipping`);
        continue;
      }

      if ( opts.skipStores?.includes(store.name) ) {
        logger.debug(`Skipping store: ${store.name}`);
        continue;
      }

      store.purge();
      logger.debug(`Cleared LruStore: ${store.name}`);
    }
  }

}