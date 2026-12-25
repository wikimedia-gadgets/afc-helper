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

const { SCRIPTS } = require( './scripts/gadget-files.js' );
SCRIPTS.forEach( ( { file } ) => require( './' + file ) );
