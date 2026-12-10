# Cork App Utils

Utilities for building single-page apps (SPAs) at the UC Davis Library. At its core is a data flow system: models, services and stores that make API requests, cache the results, and tell elements when data changes. It also holds smaller app utilities that don't need a repository of their own, such as a logger.

<!-- cork-theme:skip -->
## Documentation

The full reference, with examples for every class and function, is in the [cork-theme docs site](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils). It's generated from the JSDoc in [lib](./lib), so your editor shows the same documentation.
<!-- /cork-theme:skip -->

## Install

```bash
npm install @ucd-lib/cork-app-utils
```

## Data flow

![The cork-app-utils data flow](./cork-app-utils-workflow.png)

Each kind of data has three parts:

- **[Model](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/BaseModel):** the public API that elements call, e.g. `BookModel.get(id)`. It registers itself by name, so elements and other models can find it without importing it.
- **[Service](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/BaseService):** makes the requests, and keeps the store up to date as each one goes: loading, then loaded or error.
- **[Store](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/BaseStore):** caches the results, as entries of `{ id, state, payload, error }`, and emits an event whenever one changes.

Elements use the `LitCorkUtils` mixin to inject a model. Its events then call the element's handler methods, e.g. `_onBookGetUpdate(e)`, so the element can show the loading and error states as well as the data.

```js
import { LitElement, html } from 'lit';
import { Mixin, LitCorkUtils } from '@ucd-lib/cork-app-utils';

export default class BookDetail extends Mixin(LitElement).with(LitCorkUtils) {

  static get properties() {
    return {
      bookId: { type: String, attribute: 'book-id' },
      book: { state: true }
    };
  }

  constructor() {
    super();
    this._injectModel('BookModel');
  }

  willUpdate(props) {
    if ( props.has('bookId') ) this.BookModel.get(this.bookId);
  }

  // BookStore's 'book.get' LruStore emits 'book-get-update'
  _onBookGetUpdate(e) {
    if ( e.id === this.bookId && e.state === 'loaded' ) this.book = e.payload;
  }

  render() {
    return html`<h2>${this.book?.title}</h2>`;
  }
}

customElements.define('book-detail', BookDetail);
```

Start a new kind of data with the [CLI](#cli), then see the reference for [BaseModel](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/BaseModel), [BaseService](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/BaseService) and [BaseStore](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/BaseStore).

## Other utilities

- **[Logger](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/logger):** `getLogger(name)` gives a named console logger with levels, which can be set per logger from the URL. It can also report errors to a service.
- **[clearCache](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/clearCache):** empties cached data across models, e.g. after a save.
- **[digest](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/digest)** and **[PayloadUtils](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/PayloadUtils):** make store ids for requests.
- **[Modal](https://cork-theme.library.ucdavis.edu/elements/cork-app-modal):** `cork-app-modal`, an app-wide modal dialog opened with `CorkModalModel.show()` from anywhere in the app. Import it from `@ucd-lib/cork-app-utils/elements/cork-app-modal`. It needs `lit` and `@ucd-lib/cork-theme`.
- **[Toast](https://cork-theme.library.ucdavis.edu/elements/cork-app-toast):** `cork-app-toast`, the app's toast messages, queued and shown one after another with `CorkToastModel.show()` from anywhere in the app. Import it from `@ucd-lib/cork-app-utils/elements/cork-app-toast`. It needs `lit` and `@ucd-lib/cork-theme`.
- **[IdGenerator](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/IdGenerator):** makes element ids that won't collide with other pages' in an SPA, e.g. to link a label to its input.
- **[RequestTracker](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/RequestTracker):** counts the app's requests in flight, and waits until they're done, e.g. to act once every component on a page has loaded its data.
- **[Mixin](https://cork-theme.library.ucdavis.edu/extensions/cork-app-utils/Mixin):** applies mixins to a class, as in `Mixin(LitElement).with(LitCorkUtils)`.

## CLI

Install the package globally to get the `cork-app-utils` command:

```bash
npm install -g @ucd-lib/cork-app-utils
```

Make a model, service and store, with their wiring in place. Run it in your app's source folder:

```bash
cork-app-utils model book
# models/BookModel.js, services/BookService.js, stores/BookStore.js
```

Make a Lit element, split into a class file and a template file:

```bash
cork-app-utils lit book-detail
# book-detail.js, book-detail.tpl.js
```

<!-- cork-theme:skip -->
## Local Development

### Cork Theme Integration

cork-theme documents this package on its docs site, from the JSDoc in [lib](./lib) and the `corkTheme` field in [package.json](./package.json). So when you add a utility, put it in [lib](./lib), export it from [index.js](./index.js), and give it full JSDoc with examples. Add a file to the `!` exclusions in `corkTheme` if it isn't public.

To see your changes in cork-theme's docs site before releasing, link this checkout into cork-theme's dev environment: see [Developing an extension locally](https://github.com/ucd-library/cork-theme#developing-an-extension-locally).
<!-- /cork-theme:skip -->
