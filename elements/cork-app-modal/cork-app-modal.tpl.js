import { html, css } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { keyed } from 'lit/directives/keyed.js';

export function styles() {
  // The element renders into the page (light DOM), so its styles are scoped by its tag name
  const elementStyles = css`
    cork-app-modal {
      display: block;
    }
    cork-app-modal .cork-app-modal__spinner {
      width: 1em;
      height: 1em;
      margin-right: 0.5rem;
      vertical-align: -0.125em;
      fill: currentColor;
      animation: cork-app-modal-spin 1.5s linear infinite;
    }
    @keyframes cork-app-modal-spin {
      100% {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      cork-app-modal .cork-app-modal__spinner {
        animation: none;
      }
    }
  `;

  return [elementStyles];
}

export function render() {
  return html`
    <cork-modal
      heading=${this.modalTitle}
      ?full-width=${this.fullWidth}
      @cork-modal-close-request=${this._onCloseRequest}
      @cork-modal-close=${this._onModalClose}>
      ${keyed(this._openCount, html`<div class="cork-app-modal__content">${renderContent.call(this)}</div>`)}
      ${this.actions.map(action => renderAction.call(this, action))}
    </cork-modal>
  `;
}

/**
 * @description Renders the content option: a function's result, or a TemplateResult as it is.
 * @returns {TemplateResult|String}
 */
function renderContent(){
  if ( typeof this.modalContent === 'function' ) return this.modalContent();
  return this.modalContent || '';
}

/**
 * @description Renders an action's button, in the modal's actions slot. A button with a form option submits that form.
 * @param {Object} action - An entry from the actions option.
 * @returns {TemplateResult}
 */
function renderAction(action){
  const loading = action.disableOnLoading && this.loading;
  return html`
    <div slot="actions" class=${action.color ? `category-brand--${action.color}` : ''}>
      <button
        type=${action.form ? 'submit' : 'button'}
        form=${ifDefined(action.form || undefined)}
        value=${action.value}
        ?disabled=${loading}
        class="btn btn--${action.invert ? 'invert' : 'primary'}"
        @click=${() => { if ( !action.form ) this._onButtonClick(action.value); }}>
        ${loading ? html`
          <svg class="cork-app-modal__spinner" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
            <path d="M304 48a48 48 0 1 0 -96 0 48 48 0 1 0 96 0zm0 416a48 48 0 1 0 -96 0 48 48 0 1 0 96 0zM48 304a48 48 0 1 0 0-96 48 48 0 1 0 0 96zm464-48a48 48 0 1 0 -96 0 48 48 0 1 0 96 0zM142.9 437A48 48 0 1 0 75 369.1 48 48 0 1 0 142.9 437zm0-294.2A48 48 0 1 0 75 75a48 48 0 1 0 67.9 67.9zM369.1 437A48 48 0 1 0 437 369.1 48 48 0 1 0 369.1 437z"/>
          </svg>
        ` : ''}
        <span>${action.text}</span>
      </button>
    </div>
  `;
}
