afc-helper [![Build Status](https://github.com/wikimedia-gadgets/afc-helper/actions/workflows/unit_tests.yml/badge.svg)]
============

A tool for reviewing Articles for Creation submissions on the English Wikipedia, rewritten using clear, object-oriented JavaScript with a focus on killing bloat while adding value.

### Using
The script can be installed on the English Wikipedia by following the instructions at [WP:AFCH](https://en.wikipedia.org/wiki/WP:AFCH).

### Contributing
*Looking for detailed instructions about how to contribute to afc-helper? Check out the [Contributing](https://en.wikipedia.org/wiki/Wikipedia:WikiProject_Articles_for_creation/Helper_script/Contributing) page on Wikipedia!*

Your contributions are welcome! Please add feature requests and bug reports to [WT:AFCH](https://en.wikipedia.org/wiki/WT:AFCH) on enwiki to keep discussions centralized; GitHub also works.

If you'd like to contribute directly to the code, that's great too! In order to maintain great code quality, please submit significant changes using pull requests so that a consistent code style can be maintained throughout the project.

To serve the script locally for development, use `npm start` and follow the instructions. The server compiles LESS on each stylesheet request. Run `npm run build` to write the stylesheet to `build/afch.css`. The [Contributing](https://en.wikipedia.org/wiki/Wikipedia:WikiProject_Articles_for_creation/Helper_script/Contributing) page has more details if you get stuck.

**Protip for developers**: AFCH running using `npm start` will run in silent mode by default. That is, it will not edit any pages, but instead will output API queries to your browser console. To turn this off, add `window.afchSuppressDevEdits = false;` to your common.js file, or open a browser console and type `AFCH.consts.mockItUp = false;`

### Testing
We have unit tests! `afc-helper` uses [Jest](https://github.com/facebook/jest) for testing, a framework built on top of Jasmine that offers dead-simple mocking, built-in simulated DOM manipulation using [jsdom](https://github.com/tmpvar/jsdom), and more.

Tests are stored in the `tests` directory and are run automatically on new commits via GitHub Actions.

### Deploying
Use https://gadget-deploy.toolforge.org/, or do `npm run deploy`.

The gadget's files are listed in `scripts/gadget-files.js`, which the deploy script, the development server and the tests use.

The gadget uses a MediaWiki ResourceLoader module. Its JavaScript pages must be listed in this order in `MediaWiki:Gadgets-definition`:

```
afchelper [dependencies=mediawiki.api, mediawiki.util, mediawiki.user, mediawiki.Title, mediawiki.Uri, mediawiki.storage, mediawiki.template.mustache |namespaces=2, 118] |afchelper.js |afchelper-core.js |afchelper-page.js |afchelper-api-actions.js |afchelper-core-utils.js |afchelper-wikitext-utils.js |afchelper-preferences.js |afchelper-submission.js |afchelper-mos-order-position-finder.js |afchelper-submission-text.js |afchelper-submission-warnings.js |afchelper-submission-actions.js |afchelper-multi-select.js |afchelper-submission-forms.js |afchelper-submission-panel.js |afchelper.css
```

### Dependencies
Below is a list of dependencies and what they are involved with, so you know what to test when updating dependencies.

* MediaWiki
  * `mediawiki.template.mustache` renders the gadget’s HTML templates.
  * `vue` and `@wikimedia/codex` load on demand for the searchable multi-selects in the accept and decline forms.
* Dev Only
  * eslint - Used by CI and code editor
  * jest - Used by CI and unit tests
  * less - Compiles the stylesheet for development and deployment
  * mustache - Renders templates in tests using the same engine as MediaWiki
  * jquery - Used by CI and unit tests
  * vue and @wikimedia/codex - Render and test the same lookup component used on-wiki

### License

`afc-helper` is licensed under the GNU General Public License version 3; see LICENSE for more information.

### How to add a decline reason

- Create a maintenance category for it at [[Category:AfC submissions declined as XYZ]]. [Example.](https://en.wikipedia.org/w/index.php?title=Category:AfC_submissions_declined_as_resume-like&action=edit)
- Add it to [[Template:AfC submission/comments]]. [Example.](https://en.wikipedia.org/w/index.php?title=Template:AfC_submission/comments&curid=19469148&diff=1305864144&oldid=1304678058)
- Add it to [[Template:AfC submission/comments/doc]]. [Example.](https://en.wikipedia.org/w/index.php?title=Template:AfC_submission/comments/doc&curid=39614945&diff=1305864471&oldid=1291414231)
- Add it to [[Template:AfC submission/comments/testcases]]. [Example.](https://en.wikipedia.org/w/index.php?title=Template:AfC_submission/comments/testcases&curid=40093415&diff=1305869528&oldid=1281911402)
- Write an AFCH patch that adds it to AFCH. [Example.](https://github.com/wikimedia-gadgets/afc-helper/pull/395/files)
