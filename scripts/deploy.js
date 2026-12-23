#!/usr/bin/env node
'use strict';

const fs = require( 'fs' );
const path = require( 'path' );
const { build } = require( './build' );
const { SCRIPTS, STYLESHEET, TEMPLATES } = require( './gadget-files' );
const { Command } = require( 'commander' );
const { Mwn } = require( 'mwn' );
const simpleGit = require( 'simple-git' );

const TARGETS = [ ...SCRIPTS, STYLESHEET, TEMPLATES ];

function readCredentialsFromFile() {
	const filePath = path.join( __dirname, 'credentials.json' );
	if ( fs.existsSync( filePath ) ) {
		try {
			return JSON.parse( fs.readFileSync( filePath, 'utf8' ) );
		} catch ( e ) {
			exit( 'Failed to parse scripts/credentials.json: ' + e );
		}
	}
	return {};
}

function readCredentialsFromEnv() {
	const creds = {};
	if ( process.env.API_URL ) {
		creds.site = process.env.API_URL;
	}
	if ( process.env.USERNAME ) {
		creds.username = process.env.USERNAME;
	}
	if ( process.env.PASSWORD ) {
		creds.password = process.env.PASSWORD;
	}
	if ( process.env.ACCESS_TOKEN ) {
		creds.accessToken = process.env.ACCESS_TOKEN;
	}
	return creds;
}

function exit( msg ) {
	console.error( 'ERROR: ' + msg );
	// eslint-disable-next-line n/no-process-exit -- Stop the CLI before it can attempt an invalid deployment.
	process.exit( 1 );
}

function resolveApiUrl( site ) {
	if ( site === 'enwiki' ) {
		return 'https://en.wikipedia.org/w/api.php';
	}
	if ( site === 'testwiki' ) {
		return 'https://test.wikipedia.org/w/api.php';
	}
	if ( /^https?:\/\//.test( site ) && site.endsWith( 'api.php' ) ) {
		return site;
	}
	return null;
}

( async () => {
	const program = new Command();
	program
		.option( '-s, --site <url>', 'enwiki, testwiki, or a full wiki API endpoint' )
		.option( '-u, --username <username>', 'Wiki login username' )
		.option( '-p, --password <password>', 'Wiki login password' )
		.option( '-a, --accessToken <token>', 'OAuth2 access token (in place of username and password)' )
		.option( '-b, --base <base>', 'Base page name', 'MediaWiki:Gadget-' )
		.allowUnknownOption( false )
		.parse( process.argv );

	// Merge CLI > env vars > credentials.json
	const conf = {
		...readCredentialsFromFile(),
		...readCredentialsFromEnv(),
		...program.opts()
	};

	const apiUrl = resolveApiUrl( conf.site );
	if ( !apiUrl ) {
		exit( 'Missing or invalid --site! Pass enwiki, testwiki, or a full MediaWiki API URL, eg. https://en.wikipedia.org/w/api.php' );
	}
	if ( ( !conf.username || !conf.password ) && !conf.accessToken ) {
		exit( 'Incomplete login credentials: please provide either --accessToken or --username and --password. Or set them in scripts/credentials.json' );
	}

	await build();

	// Git info
	const git = simpleGit();
	const branch = ( await git.branch() ).current;
	const sha1 = ( await git.revparse( [ 'HEAD' ] ) );
	const hostname = new URL( apiUrl ).hostname;
	const isMainGadget = ( hostname === 'en.wikipedia.org' ) && ( conf.base === 'MediaWiki:Gadget-' );

	console.log( `Deploying to ${ hostname } with base ${ conf.base } ...` );

	// Login
	let bot;
	try {
		bot = await Mwn.init( {
			apiUrl,
			username: conf.username,
			password: conf.password,
			OAuth2AccessToken: conf.accessToken,
			userAgent: 'https://github.com/wikimedia-gadgets/afc-helper deploy.js (mwn)',
			defaultParams: {
				assert: 'user',
				maxlag: 1000000
			}
		} );
	} catch ( e ) {
		exit( 'Login failed: ', e );
	}

	for ( const { file: fileName, page: pageName } of TARGETS ) {
		const filePath = path.join( __dirname, '..', fileName );
		const pageTitle = conf.base + pageName;

		// eslint-disable-next-line security/detect-non-literal-fs-filename -- Paths come from TARGETS.
		let content = fs.readFileSync( filePath, 'utf8' );
		content = content.replace( /MediaWiki:Gadget-/g, conf.base );
		if ( isMainGadget ) {
			content = content.replace( 'AFCH.consts.beta = true;', 'AFCH.consts.beta = false;' );
		}
		const editSummary = `Updating AFCH: ${ branch } @ ${ sha1.slice( 0, 6 ) }`;

		console.log( `Deploying ${ fileName } to ${ pageTitle } ...` );
		const saveResponse = await bot.save( pageTitle, content, editSummary );
		if ( saveResponse.nochange ) {
			console.log( '\tNo change from edit' );
		} else {
			console.log( `\tSaved ${ pageTitle }` );
		}
	}

	console.log( `AFCH uploaded to ${ hostname } successfully!` );
} )();
