/**
 * Tests for src/js/submission-warnings.js
 */

/* eslint-env jest */

describe( 'AFCH.getSubmissionWarnings', () => {
	let originalApi, originalConsts, submission, blockData;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalConsts = AFCH.consts;
		AFCH.consts = { pagename: 'Draft:Example', user: 'Reviewer' };
		AFCH.api = {
			get: jest.fn( ( params ) => {
				if ( params.list === 'logevents' ) {
					return $.Deferred().resolve( { query: { logevents: [] } } );
				}
				if ( params.list === 'blocks' ) {
					return $.Deferred().resolve( { query: { blocks: blockData } } );
				}
				return $.Deferred().resolve( { pagetriagelist: { pages: [ {} ] } } );
			} )
		};
		blockData = [];

		jest.spyOn( mw.config, 'get' ).mockImplementation( ( key ) => {
			if ( key === 'wgArticleId' ) {
				return 1;
			}
			if ( key === 'wgCurRevisionId' ) {
				return 10;
			}
			return undefined;
		} );

		submission = {
			shortTitle: 'Example',
			isUnderReview: true,
			params: { reviewer: 'Reviewer' },
			getSubmitter: () => $.Deferred().resolve( 'Author' )
		};
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		AFCH.api = originalApi;
		AFCH.consts = originalConsts;
	} );

	function getWarnings( onUnmark, wikicode = '' ) {
		return new Promise( ( resolve ) => {
			AFCH.getSubmissionWarnings( {
				page: { getText: () => $.Deferred().resolve( wikicode ) },
				submission: submission,
				views: { renderView: jest.fn() },
				onUnmark: onUnmark
			} ).done( resolve );
		} );
	}

	it( 'adds an under-review warning and invokes the unmark callback', async () => {
		const onUnmark = jest.fn(),
			warnings = await getWarnings( onUnmark );

		expect( $( warnings[ 0 ] ).text() ).toContain( 'You already began reviewing this submission.' );
		$( warnings[ 0 ] ).find( 'a' ).trigger( 'click' );
		expect( onUnmark ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'warns when the submitter is currently blocked', async () => {
		submission.isUnderReview = false;
		blockData = [ {
			expiry: 'infinity',
			by: 'Admin',
			reason: 'Test block'
		} ];

		const warnings = await getWarnings( jest.fn() );

		expect( $( warnings[ 0 ] ).text() )
			.toContain( 'Submitter Author was blocked by Admin with an expiry time of infinity. Reason: Test block' );
	} );

	it( 'quickly handles HTML comments with many line breaks', async () => {
		const start = Date.now();
		await getWarnings( jest.fn(), ( '<!--' + '\n\nx'.repeat( 9 ) + '\n\n-->' ).repeat( 200 ) );
		expect( Date.now() - start ).toBeLessThan( 2000 );
	} );

	it( 'still resolves when a link has invalid percent-encoding', async () => {
		const warnings = await getWarnings( jest.fn(), '[https://en.wikipedia.org/wiki/100% A]' );
		expect( warnings.length ).toBeGreaterThan( 0 );
	} );
} );

describe( 'AFCH.getSubmissionWarnings with a <references> block', () => {
	let originalApi, originalConsts;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalConsts = AFCH.consts;
		AFCH.consts = { pagename: 'Draft:Example', user: 'Reviewer' };
		AFCH.api = {
			get: ( request ) => $.Deferred().resolve( request.action === 'pagetriagelist' ?
				{ pagetriagelist: { pages: [] } } : { query: { logevents: [], blocks: [] } } )
		};
	} );

	afterEach( () => {
		AFCH.api = originalApi;
		AFCH.consts = originalConsts;
	} );

	async function getWarningText( wikicode ) {
		const warnings = await new Promise( ( resolve ) => {
			AFCH.getSubmissionWarnings( {
				page: { getText: () => $.Deferred().resolve( wikicode ) },
				submission: { shortTitle: 'Example', params: {}, getSubmitter: () => $.Deferred().resolve( 'Author' ) },
				views: {},
				onUnmark: () => {}
			} ).done( resolve );
		} );
		return warnings.map( ( $warning ) => $warning.text() ).join( '\n' );
	}

	const references = '<references>\n<ref name="a">Source</ref>\n</references>';

	it( 'does not warn about references that are defined inside of it', async () => {
		expect( await getWarningText( 'Text<ref name="a" />\n' + references ) ).toBe( '' );
	} );

	it.each( [
		[ 'unclosed references', 'Text<ref>Source\n' + references, 'unclosed <ref> tags' ],
		[ 'references after it', references + '\nText<ref>Source</ref>', 'Not all of the <ref> tags are before the references list' ],
		[ 'references after {{reflist}}', '{{reflist}}\nText<ref>Source</ref>', 'Not all of the <ref> tags are before the references list' ]
	] )( 'still warns about %s', async ( name, wikicode, expected ) => {
		expect( await getWarningText( wikicode ) ).toContain( expected );
	} );
} );
