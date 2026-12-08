let encoder;
let warnedNoCrypto = false;

/**
 * @function digest
 * @description Makes a hex digest (hash) of a string or object, e.g. as a store id for a request with many parameters.
 * Objects are converted with JSON.stringify, so the same properties in a different order give a different digest.
 *
 * Uses crypto.subtle, in the browser or Node. Where that isn't available (e.g. a page served over plain http, other than
 * localhost), it falls back to a simple, non-cryptographic hash, and warns once in the console.
 * @param {String|Object} message - The string or object.
 * @param {Object} opts - Options.
 * @param {String} opts.algo - The algorithm: 'SHA-1', 'SHA-256', 'SHA-384' or 'SHA-512'. Default: 'SHA-256'.
 * @returns {Promise<String>} The digest, as '0x' and hex digits. The fallback hash is a decimal number string.
 * @example <caption>A store id for a query</caption>
 * import { digest } from '@ucd-lib/cork-app-utils';
 *
 * async query(query={}) {
 *   const id = await digest(query);
 *   const store = this.store.data.query;
 *
 *   await this.checkRequesting(
 *     id, store,
 *     () => this.request({
 *       url: '/api/query',
 *       fetchOptions: { method: 'POST', body: query },
 *       json: true,
 *       checkCached: () => store.get(id),
 *       onUpdate: resp => this.store.set({ ...resp, id }, store)
 *     })
 *   );
 *
 *   return store.get(id);
 * }
 *
 * @example <caption>Another algorithm</caption>
 * const id = await digest('some text', { algo: 'SHA-1' });
 */ 
async function digest(message, opts={}) {
  if( typeof message !== 'string' ) {
    message = JSON.stringify(message);
  }

  if( !globalThis.crypto?.subtle ) {
    if( !warnedNoCrypto ) {
      console.warn('crypto.subtle not available, using simple hash function');
      warnedNoCrypto = true;
    }
    return simpleHash(message);
  }

  const algo = opts.algo || 'SHA-256';  
  if( !encoder ) encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hash = await globalThis.crypto.subtle.digest(algo, data);
  const bytes = new Uint8Array( hash );
  return uint8ToHexStr( bytes );
}

/**
 * @description Converts bytes to a '0x' hex string.
 * @param {Uint8Array} uint8 - The bytes.
 * @returns {String}
 */
function uint8ToHexStr(uint8) {
  return '0x'+Array.from(uint8)
    .map((i) => i.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * @description A simple, non-cryptographic string hash, for when crypto.subtle isn't available.
 * @param {String} str - The string.
 * @returns {String} An unsigned 32-bit number, as a string.
 */
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    // Simple hash using prime multiplier
    hash = (hash * 31 + str.charCodeAt(i)) & 0xffffffff; 
  }
  return (hash >>> 0).toString();
}

export default digest;