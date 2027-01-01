/**
 * Tests for scripts/gadget-files.js
 */

/* eslint-env jest, node */

const fs = require( 'fs' );
const path = require( 'path' );
const { SCRIPTS, STYLESHEET } = require( '../scripts/gadget-files.js' );

const root = path.join( __dirname, '..' );

describe( 'gadget files', () => {
	it( 'lists every script in src/js', () => {
		const files = fs.readdirSync( path.join( root, 'src/js' ) ).map( ( name ) => 'src/js/' + name );
		const listedFiles = SCRIPTS.map( ( script ) => script.file ).filter( ( file ) => file.startsWith( 'src/js/' ) );

		expect( listedFiles.sort() ).toEqual( files.sort() );
	} );

	it( 'matches the gadget definition in README.md', () => {
		const readme = fs.readFileSync( path.join( root, 'README.md' ), 'utf8' );
		const definition = readme.match( /^\* afchelper \[.*?\](.*)$/m )[ 1 ];
		const pages = definition.split( '|' ).map( ( page ) => page.trim() ).filter( Boolean );

		expect( pages ).toEqual( [ ...SCRIPTS, STYLESHEET ].map( ( { page } ) => page ) );
	} );
} );
