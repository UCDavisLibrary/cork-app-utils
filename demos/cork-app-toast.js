/**
 * @file Demo for cork-app-toast on cork-theme's docs site (see corkTheme.demos in package.json).
 * Toasts are shown through CorkToastModel, so the demo's buttons call show() with a few examples.
 */
import { html } from 'lit';
import '@ucd-lib/cork-app-utils/elements/cork-app-toast';
import { CorkToastModel, Registry } from '@ucd-lib/cork-app-utils';

// a type of the demo's own: Font Awesome's book, in redwood
CorkToastModel.registerType({
  name: 'reminder',
  icon: html`<svg viewBox="0 0 448 512" aria-hidden="true" focusable="false"><path d="M96 0C43 0 0 43 0 96V416c0 53 43 96 96 96H384h32c17.7 0 32-14.3 32-32s-14.3-32-32-32V384c17.7 0 32-14.3 32-32V32c0-17.7-14.3-32-32-32H384 96zm0 384H352v64H96c-17.7 0-32-14.3-32-32s14.3-32 32-32zm32-240c0-8.8 7.2-16 16-16H336c8.8 0 16 7.2 16 16s-7.2 16-16 16H144c-8.8 0-16-7.2-16-16zm16 48H336c8.8 0 16 7.2 16 16s-7.2 16-16 16H144c-8.8 0-16-7.2-16-16s7.2-16 16-16z"/></svg>`,
  color: 'redwood'
});

export const actions = [
  {
    label: 'Basic',
    run: () => CorkToastModel.show('Right Ho, Jeeves is on its way to the library.')
  },
  {
    label: 'Success',
    run: () => CorkToastModel.show('Right Ho, Jeeves was added to your list.', { type: 'success' })
  },
  {
    label: 'Error with a link',
    run: () => CorkToastModel.show('Right Ho, Jeeves couldn\'t be renewed.', {
      type: 'error',
      link: { href: '#', text: 'See your holds' },
      displayTime: 0
    })
  },
  {
    label: 'A queue of three',
    run: () => {
      CorkToastModel.show('First: Right Ho, Jeeves', { displayTime: 2000 });
      CorkToastModel.show('Second: The Code of the Woosters', { displayTime: 2000 });
      CorkToastModel.show('Third: Joy in the Morning', { type: 'success', displayTime: 2000 });
    }
  },
  {
    label: 'On the next page',
    run: () => {
      CorkToastModel.show('Shown after the location changed.', { type: 'success', showOnPageLoad: true });
      // the demo changes the location itself, as a form that saves and then goes to another page would
      const appState = Registry.models.AppStateModel;
      if ( appState ) setTimeout(() => appState.setLocation(`${location.pathname}?toast-demo=${Date.now()}`), 1000);
    }
  },
  {
    label: 'Custom type',
    run: () => CorkToastModel.show('Right Ho, Jeeves is due tomorrow.', { type: 'reminder' })
  },
  {
    label: 'Clear',
    run: () => CorkToastModel.clear()
  }
];

// Starting markup for the cork-app-toast demo. Its toasts come from CorkToastModel.show()
export default `<cork-app-toast></cork-app-toast>`;
