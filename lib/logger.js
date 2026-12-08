const loggers = {};
let config = {};
const win = typeof window !== 'undefined' ? window : undefined;

// Parse log levels from URL
if ( win ) {
  let params = new URLSearchParams(win.location.search);
  if( params.has('loglevels') ) {
    if( !win.logLevels ) win.logLevels = {};
    params.get('loglevels').split(',')
      .forEach(level => {
        let [name, levelName] = level.split(':');
        win.logLevels[name.trim()] = levelName.trim();
      });
  }

  if( params.has('loglevel') ) {
    win.logLevel = params.get('loglevel');
  }

  if( params.has('disablecallerinfo') ) {
    win.disableLoggerCallerInfo = params.get('disablecallerinfo') === 'true';
  }
}


/**
 * @class Logger
 * @description A named console logger with levels: debug, info, warn and error. Made by getLogger().
 * Messages below the logger's level aren't logged. Each message starts with the logger's name, the level and, unless
 * disableCallerInfo is set, the calling function and its source location.
 * @param {String} name - The logger's name.
 */
class Logger {

  constructor(name) {
    this.name = name;
    this._initDefaultLevel();
  }

  /**
   * @description Sets the logger's level from the config: its own entry in logLevels, or logLevel, or 'info'.
   * @private
   */
  _initDefaultLevel() {
    if( config.logLevels?.[this.name] ) {
      this.defaultLevel = config.logLevels[this.name];
    } else {
      this.defaultLevel = config.logLevel || 'info';
    }
  }

  /**
   * @description The logger's level as a number: debug 0, info 1, warn 2, error 3.
   * @returns {Number}
   */
  get levelInt() {
    switch(this.level) {
      case 'debug': return 0;
      case 'info': return 1;
      case 'warn': return 2;
      case 'error': return 3;
    }
  }

  /**
   * @description The logger's level. window.logLevels[name] wins over the config, so it can be changed from the console.
   * @returns {String} 'debug', 'info', 'warn' or 'error'.
   */
  get level() {
    if( win?.logLevels && win.logLevels[this.name] ) {
      return win.logLevels[this.name];
    }
    return this.defaultLevel;
  }

  /**
   * @description Logs with console.log, if the logger's level is debug or lower.
   * @param {...*} args - What to log, as for console.log.
   */
  debug(...args) {
    if( this.levelInt > 0 ) return;
    console.log(`[${this.name}] debug ${this._getCallerLine()}:${this._twoLineFormat()}`, ...args);
  }

  /**
   * @description Logs with console.log, if the logger's level is info or lower.
   * @param {...*} args - What to log, as for console.log.
   */
  info(...args) {
    if( this.levelInt > 1 ) return;
    console.log(`[${this.name}] info ${this._getCallerLine()}:${this._twoLineFormat()}`, ...args);
  }

  /**
   * @description Logs with console.warn, if the logger's level is warn or lower.
   * @param {...*} args - What to log, as for console.log.
   */
  warn(...args) {
    if( this.levelInt > 2 ) return;
    console.warn(`[${this.name}] warn ${this._getCallerLine()}:${this._twoLineFormat()}`, ...args);
  }

  /**
   * @description Logs with console.error, and reports the error if the config's reportErrors is enabled.
   * @param {...*} args - What to log, as for console.log.
   */
  error(...args) {
    if( this.levelInt > 3 ) return;
    console.error(`[${this.name}] error ${this._getCallerLine()}:${this._twoLineFormat()}`, ...args);

    if( config.reportErrors ) {
      args.unshift(`[${this.name}] error ${this._getCallerLine(true)}:\n`);
      this.reportError(args);
    }
  }

  /**
   * @description The line break between a message's prefix and its content: none when disableCallerInfo is set.
   * @private
   * @returns {String}
   */
  _twoLineFormat() {
    if( config.disableCallerInfo ) return '';
    return '\n';
  }

  /**
   * @description The calling function and its source location, from a stack trace. Chrome, Firefox and Safari formats.
   * @private
   * @param {Boolean} force - Get it even when disableCallerInfo is set.
   * @returns {String}
   */
  _getCallerLine(force=false) {
    if( config.disableCallerInfo && force === false ) {
      return '';
    }

    try {
      throw new Error();
    } catch(e) {
      let lines = e.stack.split('\n');
      let at, method, fileColLine;

      // chrome
      if ( lines[0] && lines[0].indexOf('Error') === 0 ) {
        [at, method, fileColLine] = lines[3].trim().split(' ');
        return `${method} ${fileColLine}`;
      }

      // firefox or safari
      if ( lines.length >= 3 ){
        [method, fileColLine] = lines[2].trim().split('@');
        return `${method} ${fileColLine}`;
      }

      return '';
    }
  }

  /**
   * @description Reports an error to the config's reportErrors url, under this logger's name.
   * @param {*} error - The error or log arguments.
   */
  reportError(error) {
    reportError(this.name, error);
  }

}

/**
 * @function setLoggerConfig
 * @description Sets the config for every logger, including ones already made, and starts error reporting if it's enabled.
 *
 * It's called automatically when cork-app-utils loads, if the page has window.APP_CONFIG.logger, or a config at
 * window[window.LOGGER_CONFIG_VAR].
 *
 * Levels can also be changed for debugging, without changing the app's config:
 * - Particular loggers: ?loglevels=example:debug,my-element:warn in the URL, or window.logLevels = { example: 'debug' }.
 * These are read on every log, so window.logLevels works from the console straight away.
 * - All loggers: ?loglevel=debug in the URL, or window.logLevel = 'debug'. These replace the config's logLevel when
 * setLoggerConfig() runs, so they need a config to be set (e.g. window.APP_CONFIG.logger).
 * - ?disablecallerinfo=true in the URL, or window.disableLoggerCallerInfo = true, likewise replace disableCallerInfo.
 * @param {Object} _config - The config.
 * @param {String} _config.logLevel - The default level: 'debug', 'info', 'warn' or 'error'. Default: 'info'.
 * @param {Object} _config.logLevels - Levels for particular loggers, by name, e.g. { 'my-element': 'debug' }.
 * @param {Boolean} _config.disableCallerInfo - Leaves the calling function and source location out of messages.
 * @param {Object} _config.reportErrors - Sends uncaught errors, unhandled promise rejections and logger.error() calls to a
 * url as JSON: { error, name, pathname, search, sourceMapUrl, sourceMapExtension }, plus customAttributes.
 * See https://github.com/ucd-library/client-error-reporter.
 * @param {Boolean} _config.reportErrors.enabled - Must be true to report.
 * @param {String} _config.reportErrors.url - Where to send reports. Required.
 * @param {String} _config.reportErrors.method - The HTTP method. Default: 'POST'.
 * @param {String} _config.reportErrors.key - Sent as the x-api-key header.
 * @param {Object} _config.reportErrors.headers - Other headers.
 * @param {String} _config.reportErrors.sourceMapUrl - The bundle's source map URL, or a path on this site.
 * @param {String} _config.reportErrors.sourceMapExtension - Or, the extension to add to the erroring file's URL to get its
 * source map, e.g. '.map'.
 * @param {Object} _config.reportErrors.customAttributes - Other properties to add to each report.
 * @example <caption>Set the config</caption>
 * import { setLoggerConfig } from '@ucd-lib/cork-app-utils';
 *
 * setLoggerConfig({
 *   logLevel: 'warn',
 *   logLevels: { 'BookModel': 'debug' }
 * });
 *
 * @example <caption>From the page's config</caption>
 * <script>
 *   window.APP_CONFIG = {
 *     logger: { logLevel: 'info', disableCallerInfo: true }
 *   };
 * </script>
 *
 * @example <caption>Report errors</caption>
 * setLoggerConfig({
 *   logLevel: 'info',
 *   reportErrors: {
 *     enabled: true,
 *     url: 'https://error-reporting.example.edu/',
 *     key: 'abc123',
 *     sourceMapExtension: '.map',
 *     customAttributes: { appName: 'my-app' }
 *   }
 * });
 */
function setLoggerConfig(_config={}) {
  config = _config;

  if( !config.logLevels ) {
    config.logLevels = {};
  }

  // override logLevel from window
  if( win?.logLevel ) {
    config.logLevel = win.logLevel;
  }

  // override disableCallerInfo from window
  if( win?.disableLoggerCallerInfo ) {
    config.disableCallerInfo = win.disableLoggerCallerInfo;
  }

  // reinitalize loggers with new config
  for( let name in loggers ) {
    loggers[name]._initDefaultLevel();
  }

  initErrorReporting();
}

/**
 * @description Starts reporting uncaught errors and unhandled promise rejections, if the config enables it.
 * Turns reporting off, with a console warning, if there's no url.
 */
function initErrorReporting() {
  if( !config.reportErrors ) return;
  if( !config.reportErrors.enabled ) return;

  if( !config.reportErrors.url ) {
    console.warn('No error reporting URL set, ignoring error reporting');
    config.reportErrors = null;
  }

  if( !win?.addEventListener ) return;

  win.addEventListener('error', event => {
    let {message, filename, lineno, colno, error} = event;

    reportError('window', {
      message, filename, lineno, colno,
      stack : error?.stack,
      event : 'error'
    });
  }, {passive: true});

  // Catching unhandled promise rejections
  win.addEventListener('unhandledrejection', event => {
    let error = event.reason;

    if( error instanceof Error ) {
      reportError('window', {
        message : error.message,
        stack : error.stack,
        event : 'unhandledrejection'
      });
    } else {
      reportError('window', error);
    }
  }, {passive: true});
}

/**
 * @description Sends an error report to the config's reportErrors url, if reporting is enabled.
 * @param {String} name - The logger name, or 'window' for uncaught errors.
 * @param {*} error - The error, or log arguments.
 */
function reportError(name, error) {
  if( !config.reportErrors ) return;
  if( !config.reportErrors.enabled ) return;

  let headers = {
    'Content-Type': 'application/json'
  };

  if( config.reportErrors.key ) {
    headers['x-api-key'] = config.reportErrors.key;
  }

  if( config.reportErrors.headers ) {
    headers = Object.assign(headers, config.reportErrors.headers);
  }

  let payload = {
    error,
    name,
    pathname : win?.location?.pathname,
    search : win?.location?.search,
    sourceMapUrl : config.reportErrors.sourceMapUrl,
    sourceMapExtension : config.reportErrors.sourceMapExtension
  };

  if( payload.sourceMapUrl && payload.sourceMapUrl.indexOf('http') !== 0 && win?.location?.origin ) {
    payload.sourceMapUrl = win.location.origin + payload.sourceMapUrl;
  }

  if( config.reportErrors.customAttributes ) {
    payload = Object.assign(payload, config.reportErrors.customAttributes);
  }

  fetch(config.reportErrors.url, {
    method: config.reportErrors.method || 'POST',
    headers,
    body: JSON.stringify(payload)
  }).catch(err => {
    console.error('Error reporting failed:', err);
  });
}

/**
 * @function getLogger
 * @description Gets the logger with a name, making it the first time. Its level comes from the logger config (see
 * setLoggerConfig).
 *
 * Models, and elements with LitCorkUtils, already have one as this.logger, named after the class or element.
 * @param {String} name - The logger's name. Use it in logLevels to set this logger's level.
 * @returns {Logger} A logger, with debug(), info(), warn() and error() methods, which take anything console.log does.
 * @example <caption>In a module</caption>
 * import { getLogger } from '@ucd-lib/cork-app-utils';
 *
 * const logger = getLogger('search-utils');
 *
 * logger.debug('Parsed query', query);
 * logger.warn('Unknown filter', name);
 * logger.error('Search failed', e);
 *
 * @example <caption>Turn on debug logs for this logger</caption>
 * // in the URL
 * ?loglevels=search-utils:debug
 *
 * // or in the console
 * window.logLevels = { 'search-utils': 'debug' };
 */
function getLogger(name) {
  if( loggers[name] ) return loggers[name];
  loggers[name] = new Logger(name);
  return loggers[name];
}

if ( win ) {
  if( win.LOGGER_CONFIG_VAR ) {
    setLoggerConfig(win[win.LOGGER_CONFIG_VAR]);
  } else if( win.APP_CONFIG && win.APP_CONFIG.logger ) {
    setLoggerConfig(win.APP_CONFIG.logger);
  }
}

export {setLoggerConfig, getLogger};