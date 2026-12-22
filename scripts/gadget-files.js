'use strict';

/**
 * The files that make up the gadget. "file" is the path in this repository, and "page" is the unprefixed name of the wiki page that the file is deployed to.
 */

// In load order. When changing this list, also update the gadget definition in README.md and in MediaWiki:Gadgets-definition on the wiki.
const SCRIPTS = [
	{ file: 'src/afch.js', page: 'afchelper.js' },
	{ file: 'src/js/core.js', page: 'afchelper-core.js' },
	{ file: 'src/js/page.js', page: 'afchelper-page.js' },
	{ file: 'src/js/api-actions.js', page: 'afchelper-api-actions.js' },
	{ file: 'src/js/core-utils.js', page: 'afchelper-core-utils.js' },
	{ file: 'src/js/wikitext-utils.js', page: 'afchelper-wikitext-utils.js' },
	{ file: 'src/js/preferences.js', page: 'afchelper-preferences.js' },
	{ file: 'src/js/submission.js', page: 'afchelper-submission.js' },
	{ file: 'src/js/mos-order-position-finder.js', page: 'afchelper-mos-order-position-finder.js' },
	{ file: 'src/js/submission-text.js', page: 'afchelper-submission-text.js' },
	{ file: 'src/js/submission-warnings.js', page: 'afchelper-submission-warnings.js' },
	{ file: 'src/js/submission-actions.js', page: 'afchelper-submission-actions.js' },
	{ file: 'src/js/multi-select.js', page: 'afchelper-multi-select.js' },
	{ file: 'src/js/submission-forms.js', page: 'afchelper-submission-forms.js' },
	{ file: 'src/js/submission-panel.js', page: 'afchelper-submission-panel.js' }
];

// Compiled from src/less by scripts/build.js
const STYLESHEET = { file: 'build/afch.css', page: 'afchelper.css' };

// Not part of the gadget definition. src/js/submission-panel.js requests this page when the panel opens.
const TEMPLATES = { file: 'src/templates/tpl-submissions.html', page: 'afchelper-tpl-submissions.js' };

module.exports = { SCRIPTS, STYLESHEET, TEMPLATES };
