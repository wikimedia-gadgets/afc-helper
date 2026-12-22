#!/usr/bin/env node
'use strict';

const fs = require( 'fs/promises' );
const path = require( 'path' );
const less = require( 'less' );

const LESS = `
	@import "general.less";
	@import "submissions.less";
`;

async function compileLess() {
	const result = await less.render( LESS, {
		paths: [ path.join( __dirname, '../src/less' ) ]
	} );
	return result.css;
}

async function build() {
	const css = await compileLess();
	const output = path.join( __dirname, '../build' );
	await fs.mkdir( output, { recursive: true } );
	await fs.writeFile( path.join( output, 'afch.css' ), css );
}

if ( require.main === module ) {
	build();
}

module.exports = { build, compileLess };
