let isBrowser = typeof window !== 'undefined';

if( isBrowser && !window._corkAppUtils ) {
  window._corkAppUtils = {};
}

/**
 * @function setGlobal
 * @description Sets a value on window._corkAppUtils, so that every copy of cork-app-utils on a page shares it
 * (e.g. the EventBus and Registry). Does nothing outside the browser.
 * @param {String} key - The key.
 * @param {*} value - The value.
 */
function setGlobal(key, value) {
  if( !isBrowser ) return;
  window._corkAppUtils[key] = value;
}

/**
 * @function getGlobal
 * @description Gets a value from window._corkAppUtils.
 * @param {String} key - The key.
 * @returns {*} The value, or null outside the browser.
 */
function getGlobal(key) {
  if( !isBrowser ) return null;
  return window._corkAppUtils[key];
}

export {
  setGlobal,
  getGlobal
}