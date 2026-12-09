/**
 * @class IdGenerator
 * @description Makes element ids that won't collide with others on the page. In a SPA, many pages are in the DOM at once,
 * so a hard-coded id, e.g. <label for="title">, might be accidentally used multiple times for different elements.
 * 
 * Constructor can take either an element or options object as the first argument. 
 *
 * Each instance has its own random part, and get(key) returns the same id for the same key, so a label and its input can
 * share one. Make an instance per element, e.g. in its constructor, and pass the element, so its ids start with its tag name.
 *
 * The ids are for the DOM only. They're random but not secure (Math.random), so don't use them as security nonces, e.g. for a
 * Content Security Policy.
 * @param {HTMLElement} host - Optional. The element the ids are for, usually 'this' in its constructor. Its tag name becomes the
 * prefix, e.g. 'book-search'. Or pass the options as the first argument, without an element.
 * @param {Object} opts - Options.
 * @param {String} opts.prefix - A readable start for the ids, e.g. 'book-search', which makes them easier to recognize in the
 * browser's dev tools. A random part is still added, so two instances with the same prefix don't collide. Start it with a letter.
 * Default: the host's tag name, or, without a host, none, so ids are 'r' and the random part.
 * @param {Number} opts.autoIncrement - The number the first id ends with. Default: 1
 * @property {HTMLElement|null} host - The element passed in, if any.
 * @property {String} prefix - The start of every id: the prefix (or the host's tag name), if any, and the random part, e.g. 'book-search-k3x9q2ab--'.
 * @property {Number} autoIncrement - The number the next new id ends with.
 * @example <caption>A label and its input</caption>
 * import { LitElement, html } from 'lit';
 * import { IdGenerator } from '@ucd-lib/cork-app-utils';
 *
 * export default class BookSearch extends LitElement {
 *
 *   constructor() {
 *     super();
 *     // ids start with the tag name, e.g. 'book-search-k3x9q2ab--1'
 *     this.ctl = { idGen: new IdGenerator(this) };
 *   }
 *
 *   render() {
 *     // the same key gives the same id, so the label is linked to its input
 *     return html`
 *       <div class="field-container">
 *         <label for=${this.ctl.idGen.get('title')}>Title</label>
 *         <input id=${this.ctl.idGen.get('title')} type="text">
 *       </div>
 *     `;
 *   }
 * }
 *
 * @example <caption>A hint, with aria-describedby</caption>
 * html`
 *   <div class="field-container">
 *     <label for=${this.ctl.idGen.get('isbn')}>ISBN</label>
 *     <input id=${this.ctl.idGen.get('isbn')} aria-describedby=${this.ctl.idGen.get('isbn-hint')}>
 *     <p id=${this.ctl.idGen.get('isbn-hint')}>10 or 13 digits, e.g. 9780140284126</p>
 *   </div>
 * `
 *
 * @example <caption>A toggle, with aria-controls</caption>
 * html`
 *   <button aria-controls=${this.ctl.idGen.get('filters')} aria-expanded=${this.filtersOpen ? 'true' : 'false'}
 *     @click=${() => this.filtersOpen = !this.filtersOpen}>Filters</button>
 *   <div id=${this.ctl.idGen.get('filters')} ?hidden=${!this.filtersOpen}>...</div>
 * `
 *
 * @example <caption>A form submitted by a button in cork-modal's actions</caption>
 * html`
 *   <cork-modal heading="Suggest a book">
 *     <form id=${this.ctl.idGen.get('suggest-form')} @submit=${this._onSuggest}>...</form>
 *     <button type="submit" form=${this.ctl.idGen.get('suggest-form')} class="btn btn--primary">Suggest</button>
 *   </cork-modal>
 * `
 *
 * @example <caption>Without an element</caption>
 * // e.g. in a plain module. With no prefix, ids are like 'rk3x9q2ab--1'
 * const idGen = new IdGenerator({ prefix: 'book-search' });
 * idGen.get('title'); // e.g. 'book-search-k3x9q2ab--1'
 * idGen.get('title'); // the same id
 * idGen.get();        // e.g. 'book-search-k3x9q2ab--2': a new id each time, without a key
 *
 */
export default class IdGenerator {

  constructor(host, opts={}){
    // new IdGenerator(opts), without an element. A missing host, e.g. new IdGenerator(null, opts), keeps the opts
    if ( !IdGenerator.isElement(host) ) {
      if ( host && typeof host === 'object' ) opts = host;
      host = null;
    }
    this.host = host;
    this.autoIncrement = Number.isInteger(opts?.autoIncrement) ? opts.autoIncrement : 1;
    this.map = new Map();

    const prefix = opts?.prefix || host?.localName || '';
    this.prefix = prefix ? `${prefix}-${IdGenerator.getRand()}--` : `${IdGenerator.getRand('r')}--`;
  }

  /**
   * @description Checks whether a value is an element.
   * @param {*} value - The value.
   * @returns {Boolean}
   */
  static isElement(value){
    // don't use HTMLElement, which isn't defined outside the browser.
    return value?.nodeType === 1 && typeof value.localName === 'string';
  }

  /**
   * @description Makes a random string of 8 letters and digits.
   * @param {String} prefix - Put before it, e.g. a letter, so it can start an id. Default: ''
   * @returns {String}
   * @example
   * IdGenerator.getRand('r'); // e.g. 'rk3x9q2ab'
   */
  static getRand(prefix=''){
    // Math.random() can have few digits (e.g. 0.5 is '0.i' in base 36), so pad, then cut to a fixed length
    const rand = Math.random().toString(36).substring(2).padEnd(8, '0').substring(0, 8);
    return `${prefix}${rand}`;
  }

  /**
   * @description Gets the id for a key, making it the first time. Without a key, makes a new id each time.
   * @param {String} key - A name for the id within the element, e.g. 'title'. The same key always gives the same id.
   * @returns {String} The id, e.g. 'rk3x9q2ab--1'.
   * @example
   * html`<label for=${this.ctl.idGen.get('title')}>Title</label><input id=${this.ctl.idGen.get('title')}>`
   */
  get(key){
    if ( key && this.map.has(key) ) {
      return this.map.get(key);
    }
    const id = `${this.prefix}${this.autoIncrement++}`;
    if ( key ) this.map.set(key, id);
    return id;
  }

  /**
   * @description Checks whether a key has an id yet.
   * @param {String} key - The key.
   * @returns {Boolean}
   */
  has(key){
    return this.map.has(key);
  }

  /**
   * @description Forgets the keys' ids, so each key gets a new id next time, e.g. when a reusable form is reset.
   * The numbers keep counting up, so the new ids never repeat the old ones.
   */
  clear(){
    this.map.clear();
  }
}
