/**
 * Tests for src/js/api-actions.js
 */

/* eslint-env jest */

describe( 'AFCH.actions.addLogHeaderIfNeeded()', () => {
	const monthNames = [
		'January', 'February', 'March', 'April', 'May', 'June',
		'July', 'August', 'September', 'October', 'November', 'December'
	];
	const now = new Date();
	const currentHeader = '=== ' + monthNames[ now.getUTCMonth() ] + ' ' + now.getUTCFullYear() + ' ===';

	it( 'adds the current month header when one is missing', () => {
		expect( AFCH.actions.addLogHeaderIfNeeded( '' ) ).toBe( '\n\n' + currentHeader );
	} );

	it( 'does not add a duplicate current month header', () => {
		expect( AFCH.actions.addLogHeaderIfNeeded( currentHeader + '\n# Existing log entry' ) ).toBe( '' );
	} );
} );

describe( 'AFCH.actions.notifyUser()', () => {
	let originalApi, originalPrefs, originalConsts;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalPrefs = AFCH.prefs;
		originalConsts = AFCH.consts;
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		AFCH.api = originalApi;
		AFCH.prefs = originalPrefs;
		AFCH.consts = originalConsts;
	} );

	it.each( [
		{
			autoSubscribe: false,
			apiAction: 'edit',
			titleProperty: 'title',
			expectedTitle: 'User talk:Novem Linguae',
			textProperty: 'appendtext',
			expectedText: '\n\nNotice',
			success: 'Success',
			queryCount: 2
		},
		{
			autoSubscribe: true,
			apiAction: 'discussiontoolsedit',
			titleProperty: 'page',
			expectedTitle: 'User talk:Novem Linguae',
			textProperty: 'wikitext',
			expectedText: 'Notice',
			success: 'success',
			queryCount: 2
		}
	] )( 'follows user talk page redirects when autoSubscribe=$autoSubscribe', async ( {
		autoSubscribe, apiAction, titleProperty, expectedTitle, textProperty, expectedText, success, queryCount
	} ) => {
		AFCH.api = {
			get: jest.fn( ( request ) => $.Deferred().resolve( {
				query: {
					pages: request.redirects ?
						{ 456: { pageid: 456, title: 'User talk:Novem Linguae' } } :
						{ 123: { pageid: 123, title: 'User talk:NovemBot' } }
				}
			} ) ),
			postWithEditToken: jest.fn().mockReturnValue( $.Deferred().resolve( {
				[ apiAction ]: { result: success, newrevid: 123 }
			} ) )
		};
		AFCH.prefs = { autoSubscribe: autoSubscribe, noWatch: false };
		AFCH.consts = {
			mockItUp: false,
			tag: 'AFCH',
			nullstatus: { update: jest.fn() }
		};

		await expect( AFCH.actions.notifyUser( 'NovemBot', {
			message: 'Notice',
			hide: true
		} ) ).resolves.toBeUndefined();

		expect( AFCH.api.get ).toHaveBeenNthCalledWith( 1, {
			action: 'query',
			prop: 'info',
			titles: 'User talk:NovemBot'
		} );
		expect( AFCH.api.get ).toHaveBeenCalledTimes( queryCount );
		expect( AFCH.api.get ).toHaveBeenNthCalledWith( 2, {
			action: 'query',
			prop: 'info',
			titles: 'User talk:NovemBot',
			redirects: true
		} );

		const expectedRequest = {
			action: apiAction,
			[ titleProperty ]: expectedTitle,
			[ textProperty ]: expectedText
		};
		if ( !autoSubscribe ) {
			expectedRequest.redirect = false;
		}
		expect( AFCH.api.postWithEditToken ).toHaveBeenCalledWith( expect.objectContaining( expectedRequest ) );
	} );

	describe( 'with an untrusted target', () => {
		beforeEach( () => {
			AFCH.api = {
				get: jest.fn( ( request ) => $.Deferred().resolve( {
					query: { pages: { 1: { pageid: 1, title: request.redirects ? 'MediaWiki:Common.js' : request.titles } } }
				} ) ),
				postWithEditToken: jest.fn().mockReturnValue( $.Deferred().resolve( { edit: { result: 'Success', newrevid: 123 } } ) )
			};
			AFCH.prefs = { autoSubscribe: false };
			AFCH.consts = { nullstatus: { update: jest.fn() } };
		} );

		it.each( [ 'User:Example/common.js', 'MediaWiki:Common.js', ':Main Page', 'Foo#}}', 'Foo|bar', '' ] )( 'does not notify "%s"', async ( user ) => {
			await expect( AFCH.actions.notifyUser( user, { message: 'Notice', hide: true } ) ).rejects.toBe( 'invalid-username' );
			expect( AFCH.api.postWithEditToken ).not.toHaveBeenCalled();
		} );

		it( 'does not follow a user talk page redirect to another namespace', () => {
			AFCH.actions.notifyUser( 'Example', { message: 'Notice', hide: true } );

			expect( AFCH.api.get ).toHaveBeenCalledTimes( 2 );
			expect( AFCH.api.postWithEditToken ).not.toHaveBeenCalled();
			expect( AFCH.consts.nullstatus.update ).toHaveBeenCalledWith( expect.stringContaining( 'redirect-to-other-namespace' ) );
		} );
	} );
} );

describe( 'AFCH.actions edit tags', () => {
	let originalApi, originalPrefs, originalConsts;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalPrefs = AFCH.prefs;
		originalConsts = AFCH.consts;
		AFCH.api = {
			postWithEditToken: jest.fn().mockReturnValue( $.Deferred().resolve( {
				edit: { result: 'Success', newrevid: 123 },
				move: { to: 'Example' }
			} ) )
		};
		AFCH.prefs = { noWatch: false };
		AFCH.consts = {
			mockItUp: false,
			tag: 'AFCH',
			nullstatus: { update: jest.fn() }
		};
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		AFCH.api = originalApi;
		AFCH.prefs = originalPrefs;
		AFCH.consts = originalConsts;
	} );

	it.each( [
		[ undefined, 'AFCH' ],
		[ 'AFCH-accept', 'AFCH|AFCH-accept' ]
	] )( 'getTags( %s ) returns %s', ( actionTag, expectedTags ) => {
		expect( AFCH.actions.getTags( actionTag ) ).toBe( expectedTags );
	} );

	it( 'editPage adds the action tag to the edit request', () => {
		AFCH.actions.editPage( 'Draft:Example', {
			contents: 'Text',
			summary: 'Commenting on submission',
			hide: true,
			actionTag: 'AFCH-comment'
		} );

		const request = AFCH.api.postWithEditToken.mock.calls[ 0 ][ 0 ];
		expect( request.tags ).toBe( 'AFCH|AFCH-comment' );
		expect( request ).not.toHaveProperty( 'actionTag' );
	} );

	it( 'movePage uses only the AFCH tag', () => {
		AFCH.actions.movePage( 'Draft:Example', 'Example', 'Publishing', { movetalk: true }, true );

		expect( AFCH.api.postWithEditToken.mock.calls[ 0 ][ 0 ].tags ).toBe( 'AFCH' );
	} );
} );

describe( 'AFCH.actions failures', () => {
	let originalApi, originalPrefs, originalConsts, $finishedText;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalPrefs = AFCH.prefs;
		originalConsts = AFCH.consts;
		AFCH.api = { postWithEditToken: () => $.Deferred().reject( 'protectedpage' ) };
		AFCH.prefs = {};
		AFCH.consts = { tag: 'AFCH', pagelink: '', nullstatus: { update: () => {} } };
		$finishedText = $( '<span>' ).attr( 'id', 'afchFinishedText' ).appendTo( document.body );
		AFCH.status.init( document.body );
		$finishedText.text( AFCH.status.getFinishedText() );
	} );

	afterEach( () => {
		$finishedText.remove();
		AFCH.status.$container.remove();
		AFCH.status.$container = false;
		AFCH.api = originalApi;
		AFCH.prefs = originalPrefs;
		AFCH.consts = originalConsts;
	} );

	it.each( [
		[ 'edit', () => AFCH.actions.editPage( 'Example', { contents: '', hide: true } ) ],
		[ 'move', () => AFCH.actions.movePage( 'Draft:Example', 'Example', '', {}, true ) ]
	] )( 'changes the final message after a failed %s, until the next action', ( name, run ) => {
		expect( $finishedText.text() ).toBe( 'Done' );
		run();
		expect( $finishedText.text() ).toBe( 'Finished with errors' );
		expect( AFCH.status.getFinishedText() ).toBe( 'Finished with errors' );
		AFCH.status.$container.remove();
		AFCH.status.init( document.body );
		expect( AFCH.status.getFinishedText() ).toBe( 'Done' );
	} );
} );
