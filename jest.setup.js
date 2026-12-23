/**
 * This script sets up the DOM, loads and mocks a few commonly
 * used tools, and creates helper functions that supplement
 * the actual tests themselves.
 */

/* eslint-env jest, node */

// mock-mediawiki provides mw.template but not its Mustache compiler.
const Mustache = require( 'mustache' );
mw.template.registerCompiler( 'mustache', {
	compile: ( source ) => ( {
		render: ( data ) => $( $.parseHTML( Mustache.render( source, data ) ) )
	} )
} );

inUnitTestEnvironment = true;

window.AFCH = {};

require( './src/afch.js' );
require( './src/js/core.js' );
require( './src/js/page.js' );
require( './src/js/api-actions.js' );
require( './src/js/core-utils.js' );
require( './src/js/wikitext-utils.js' );
require( './src/js/preferences.js' );
require( './src/js/submission.js' );
require( './src/js/mos-order-position-finder.js' );
require( './src/js/submission-text.js' );
require( './src/js/submission-warnings.js' );
require( './src/js/submission-actions.js' );
require( './src/js/submission-forms.js' );
require( './src/js/submission-panel.js' );
