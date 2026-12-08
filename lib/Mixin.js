 /**
  * From:
  * https://stackoverflow.com/questions/41839198/applying-behaviors-with-js-mixins-in-polymer-2
  * */

/**
 * @class MixinBuilder
 * @description Applies mixins to a base class. Made by Mixin().
 * @param {Class} superclass - The class to extend.
 */
class MixinBuilder {
  constructor(superclass) {
    this.superclass = superclass;
  }

  /**
   * @description Applies the mixins in order, each wrapping the class before it.
   * @param {...Function} mixins - Mixins: functions that take a class and return a class that extends it.
   * @returns {Class} The new class.
   */
  with(...mixins) {
    return mixins.reduce((c, mixin) => mixin(c), this.superclass);
  }
}

/**
 * @function Mixin
 * @description Extends a class with one or more mixins, in a readable form: Mixin(Base).with(MixinA, MixinB).
 * The same as MixinB(MixinA(Base)).
 * @param {Class} superclass - The class to extend, e.g. LitElement.
 * @returns {MixinBuilder} Call its with() method with the mixins.
 * @example <caption>A Lit element with LitCorkUtils</caption>
 * import { LitElement } from 'lit';
 * import { Mixin, LitCorkUtils } from '@ucd-lib/cork-app-utils';
 *
 * export default class MyElement extends Mixin(LitElement)
 *   .with(LitCorkUtils) {
 *
 *   constructor() {
 *     super();
 *     this._injectModel('BookModel');
 *   }
 * }
 *
 * @example <caption>Several mixins</caption>
 * import { LitElement } from 'lit';
 * import { Mixin, LitCorkUtils } from '@ucd-lib/cork-app-utils';
 * import { MainDomElementMixin } from '@ucd-lib/cork-theme/utils/mixins';
 *
 * // applied in order: LitCorkUtils wraps LitElement, then MainDomElementMixin wraps that
 * class MyElement extends Mixin(LitElement).with(LitCorkUtils, MainDomElementMixin) {}
 *
 * @example <caption>Writing a mixin</caption>
 * const MyMixin = superclass => class extends superclass {
 *   sayHello() {
 *     this.logger.info('hello');
 *   }
 * };
 */
const Mixin = (superclass) => new MixinBuilder(superclass);

export default Mixin;