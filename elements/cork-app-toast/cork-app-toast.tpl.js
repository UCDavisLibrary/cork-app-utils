import { html, css } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';

export function styles() {
  // The element renders into the page (light DOM), so its styles are scoped by its tag name
  const elementStyles = css`
    cork-app-toast {
      display: block;
    }
    cork-app-toast .cork-app-toast__icon {
      display: flex;
    }
    cork-app-toast .cork-app-toast__icon svg {
      width: 1em;
      height: 1em;
      fill: currentColor;
    }
  `;

  return [elementStyles];
}

export function render() {
  const item = this._current;
  const type = item?.type;
  // a built-in type is cork-toast's own; anything else gives its icon, color and alert
  const builtIn = type?.builtIn;
  return html`
    <cork-toast
      type=${builtIn ? type.name : 'basic'}
      position=${this.position || 'bottom-left'}
      color=${!builtIn && type?.color ? type.color : ''}
      ?alert=${!builtIn && !!type?.alert}
      duration=${item ? item.displayTime : 0}
      style=${styleMap(item ? { '--cork-toast-transition-duration': `${item.animationTime}ms` } : {})}>
      ${!builtIn && type?.icon ? html`<span slot="icon" class="cork-app-toast__icon">${type.icon}</span>` : ''}
      ${item?.text || ''}
      ${item?.link ? html`<a href=${item.link.href}>${item.link.text}</a>` : ''}
    </cork-toast>
  `;
}
