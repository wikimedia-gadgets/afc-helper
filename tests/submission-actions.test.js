/**
 * Tests for src/js/submission-actions.js
 */

/* eslint-env jest */

describe( 'AFCH.SubmissionActions', () => {
	describe( 'acceptance categorization', () => {
		let OriginalPage, originalApi, originalConsts, edits, apiGet;

		beforeEach( () => {
			OriginalPage = AFCH.Page;
			originalApi = AFCH.api;
			originalConsts = AFCH.consts;
			edits = jest.fn();
			apiGet = jest.fn( () => $.Deferred().resolve( { query: { backlinks: [ { title: 'Linked article' } ] } } ) );
			AFCH.api = { get: apiGet };
			AFCH.consts = { user: 'Reviewer', actionTags: { accept: 'AFCH-accept' } };
			AFCH.Page = function ( title ) {
				const page = new OriginalPage( title );
				page.edit = ( options ) => {
					edits( page.rawTitle, options );
					return $.Deferred().resolve();
				};
				page.getText = () => $.Deferred().resolve( '{{afc contrib|existing}}' );
				return page;
			};
			jest.spyOn( AFCH.actions, 'movePage' ).mockImplementation( ( from, to ) => $.Deferred().resolve( { to: to } ) );
			jest.spyOn( AFCH.actions, 'logAfc' ).mockImplementation( () => {} );
			jest.spyOn( AFCH, 'addTalkPageBanners' ).mockReturnValue( '' );
		} );

		afterEach( () => {
			jest.restoreAllMocks();
			AFCH.Page = OriginalPage;
			AFCH.api = originalApi;
			AFCH.consts = originalConsts;
		} );

		function accept( title, categories, wikicode = '{{Short description|Example}}\nLead.', options = {} ) {
			const actions = new AFCH.SubmissionActions( {
				$afch: $( '<div>' ),
				page: { rawTitle: 'Draft:Example', additionalData: {} },
				submission: { getSubmitter: () => $.Deferred().resolve( 'Author' ) },
				prepareForProcessing: jest.fn()
			} );
			actions.handleAccept( $.extend( {
				afchText: new AFCH.Text( wikicode ),
				newTitle: title,
				newCategories: categories,
				existingWikiProjects: [],
				newAssessment: 'Start'
			}, options ) );
		}

		it( 'does not place {{Uncategorized}} in articles with categories', () => {
			accept( 'Example', [ 'People' ] );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toContain( '[[Category:People]]' );
			expect( article ).not.toContain( '{{Uncategorized' );
		} );

		it( 'does place {{Uncategorized}} in articles without categories', () => {
			accept( 'Example', [] );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toContain( '{{Uncategorized' );
		} );

		it( 'removes existing uncategorized tags when biography categories are added', () => {
			const wikicode = '{{Uncategorized|date=November 2026}}\nLead.\n{{uncategorized|date=2025}}';
			accept( 'Example', [], wikicode, {
				isBiography: true,
				birthYear: '1901',
				lifeStatus: 'unknown',
				subjectName: ''
			} );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toContain( '[[Category:1901 births]]' );
			expect( article ).not.toMatch( /\{\{\s*uncategorized\b/i );
		} );

		it( 'replaces existing uncategorized tags when no categories are added', () => {
			const wikicode = '{{Uncategorized|date=November 2026}}\nLead.\n{{example-stub}}';
			accept( 'Example', [], wikicode );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toBe(
				'Lead.\n\n{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n{{example-stub}}\n'
			);
		} );

		it( 'replaces an existing DEFAULTSORT with the biography subject name instead of duplicating it', () => {
			accept( 'Example', [ 'People' ], 'Lead.\n{{DEFAULTSORT:Doe, John}}', {
				isBiography: true,
				birthYear: '1901',
				lifeStatus: 'unknown',
				subjectName: 'Doe, Johnny'
			} );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article.match( /DEFAULTSORT/g ) ).toHaveLength( 1 );
			expect( article ).toContain( '{{DEFAULTSORT:Doe, Johnny}}' );
		} );

		it( 'places the biography DEFAULTSORT in MOS order before categories and stub templates', () => {
			accept( 'Example', [ 'People' ], 'Lead.\n\n{{example-stub}}', {
				isBiography: true,
				birthYear: '1901',
				lifeStatus: 'unknown',
				subjectName: 'Doe, John'
			} );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			const sortKey = article.indexOf( '{{DEFAULTSORT:Doe, John}}' );
			expect( sortKey ).toBeGreaterThan( -1 );
			expect( sortKey ).toBeLessThan( article.indexOf( '[[Category:People]]' ) );
			expect( sortKey ).toBeLessThan( article.indexOf( '{{example-stub}}' ) );
		} );

		it( 'keeps DEFAULTSORT examples in comments when replacing the sort key', () => {
			accept( 'Example', [ 'People' ], 'Lead.\n<!-- {{DEFAULTSORT:Example}} -->\n{{DEFAULTSORT:Doe, John}}', {
				isBiography: true,
				birthYear: '1901',
				lifeStatus: 'unknown',
				subjectName: 'Doe, Johnny'
			} );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toContain( '<!-- {{DEFAULTSORT:Example}} -->' );
			expect( article.match( /\{\{DEFAULTSORT:Doe, John\}\}/g ) ).toBeNull();
			expect( article.match( /\{\{DEFAULTSORT:Doe, Johnny\}\}/g ) ).toHaveLength( 1 );
		} );

		it( 'places {{Uncategorized}} in the right spot according to MOS:ORDER', () => {
			const wikicode =
`{{AfC submission||u=Author}}
{{Short description|Example}}
{{Infobox person}}
Lead.

== References ==
{{reflist}}

{{DEFAULTSORT:Example}}
{{example-stub}}`;
			const expectedWikicode =
`{{Infobox person}}
Lead.

== References ==
{{reflist}}

{{DEFAULTSORT:Example}}

{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}

{{example-stub}}
`;
			accept( 'Example', [], wikicode );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toBe( expectedWikicode );
		} );

		it.each( [
			[ 'the backlink check succeeds', () => $.Deferred().resolve( { query: { backlinks: [] } } ), 'Example' ],
			[ 'the backlink check fails', () => $.Deferred().reject( 'network error' ), 'Example' ],
			[ 'the new page is not in mainspace', () => $.Deferred().resolve( { query: { backlinks: [] } } ), 'Wikipedia:Example' ]
		] )( 'adds the accept edit tag to only the article cleanup edit when %s', ( _, backlinkResponse, title ) => {
			apiGet.mockImplementation( backlinkResponse );
			accept( title, [ 'People' ] );
			const taggedEdits = edits.mock.calls.filter( ( call ) => call[ 1 ].actionTag );
			expect( taggedEdits ).toHaveLength( 1 );
			expect( taggedEdits[ 0 ][ 0 ] ).toBe( title );
			expect( taggedEdits[ 0 ][ 1 ].actionTag ).toBe( 'AFCH-accept' );
			expect( AFCH.actions.movePage.mock.calls[ 0 ][ 3 ] ).toEqual( { movetalk: true } );
		} );

		it( 'checks backlinks to the moved title and waits before tagging an orphan', () => {
			const move = $.Deferred();
			const backlinks = $.Deferred();
			AFCH.actions.movePage.mockReturnValue( move );
			apiGet.mockReturnValue( backlinks );
			accept( 'New title', [ 'People' ], '{{Infobox person}}\nLead.' );
			expect( apiGet ).not.toHaveBeenCalled();
			move.resolve( { to: 'New title' } );
			expect( apiGet ).toHaveBeenCalledWith( {
				action: 'query',
				list: 'backlinks',
				bltitle: 'New title',
				blnamespace: 0,
				bllimit: 1,
				formatversion: 2
			} );
			expect( edits.mock.calls.some( ( call ) => call[ 0 ] === 'New title' ) ).toBe( false );
			backlinks.resolve( { query: { backlinks: [] } } );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'New title' )[ 1 ].contents;
			expect( article ).toBe(
				'{{Orphan|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n' +
				'{{Infobox person}}\nLead.\n\n[[Category:People]]\n'
			);
		} );

		it( 'places orphan near the top and uncategorized near the bottom when both are needed', () => {
			apiGet.mockReturnValue( $.Deferred().resolve( { query: { backlinks: [] } } ) );
			accept( 'Example', [], '{{Infobox person}}\nLead.\n\n{{Uncategorized|date=May 2020}}\n{{example-stub}}' );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toBe(
				'{{Orphan|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n' +
				'{{Infobox person}}\nLead.\n\n' +
				'{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n{{example-stub}}\n'
			);
		} );

		it( 'removes existing orphan tags when mainspace backlinks exist', () => {
			accept( 'Example', [ 'People' ], '{{Orphan|date=May 2020}}\nLead.\n{{Orphan}}' );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).not.toMatch( /\{\{\s*orphan\b/i );
			expect( article ).toContain( '[[Category:People]]' );
		} );

		it( 'follows an empty continued backlink result before deciding whether to tag', () => {
			apiGet
				.mockReturnValueOnce( $.Deferred().resolve( { query: { backlinks: [] }, continue: { blcontinue: 'next', continue: '-||' } } ) )
				.mockReturnValueOnce( $.Deferred().resolve( { query: { backlinks: [ { title: 'Other article' } ] } } ) );
			accept( 'Example', [ 'People' ], 'Lead.' );
			expect( apiGet ).toHaveBeenLastCalledWith( expect.objectContaining( { blcontinue: 'next' } ) );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).not.toContain( '{{Orphan|' );
		} );

		it( 'silently preserves existing orphan tags when backlink checks fail', () => {
			apiGet.mockReturnValue( $.Deferred().reject( 'network error' ) );
			accept( 'Example', [ 'People' ], '{{Orphan|date=May 2020}}\nLead.' );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).toContain( '{{Orphan|date=May 2020}}' );
			expect( article ).toContain( '[[Category:People]]' );
		} );

		it( 'does not treat a malformed backlink response as no backlinks', () => {
			apiGet.mockReturnValue( $.Deferred().resolve( { query: {} } ) );
			accept( 'Example', [ 'People' ], 'Lead.' );
			const article = edits.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( article ).not.toContain( '{{Orphan|' );
		} );
	} );

	it( 'updates the submitter and writes the submission text', () => {
		const page = { edit: jest.fn() },
			submission = {
				setStatus: jest.fn(),
				makeWikicode: jest.fn( () => 'updated template' )
			},
			text = {
				updateAfcTemplates: jest.fn(),
				cleanUp: jest.fn(),
				get: jest.fn( () => 'updated wikitext' )
			},
			actions = new AFCH.SubmissionActions( {
				$afch: $( '<div>' ),
				page: page,
				submission: submission,
				prepareForProcessing: jest.fn()
			} );

		actions.handleSubmit( {
			afchText: text,
			submitType: 'other',
			submitterName: 'Author'
		} );

		expect( submission.setStatus ).toHaveBeenCalledWith( '', { u: 'Author' } );
		expect( text.updateAfcTemplates ).toHaveBeenCalledWith( 'updated template' );
		expect( text.cleanUp ).toHaveBeenCalledTimes( 1 );
		expect( page.edit ).toHaveBeenCalledWith( {
			contents: 'updated wikitext',
			summary: 'Submitting'
		} );
	} );

	describe( 'moderator action edit tags', () => {
		let originalConsts, originalUserData, page, submission, text, actions;

		beforeEach( () => {
			originalConsts = AFCH.consts;
			originalUserData = AFCH.userData;
			AFCH.consts = {
				user: 'Reviewer',
				actionTags: { accept: 'AFCH-accept', decline: 'AFCH-decline', comment: 'AFCH-comment' }
			};
			AFCH.userData = { get: jest.fn( () => ( {} ) ), set: jest.fn() };
			page = { edit: jest.fn(), additionalData: {} };
			submission = {
				setStatus: jest.fn(),
				addNewComment: jest.fn(),
				makeWikicode: jest.fn( () => 'updated template' ),
				getSubmitter: jest.fn( () => $.Deferred().resolve( 'Author' ) )
			};
			jest.spyOn( AFCH.actions, 'logAfc' ).mockImplementation( () => {} );
			text = {
				updateAfcTemplates: jest.fn(),
				cleanUp: jest.fn(),
				get: jest.fn( () => 'updated wikitext' )
			};
			actions = new AFCH.SubmissionActions( {
				$afch: $( '<div>' ),
				page: page,
				submission: submission,
				prepareForProcessing: jest.fn()
			} );
		} );

		afterEach( () => {
			jest.restoreAllMocks();
			AFCH.consts = originalConsts;
			AFCH.userData = originalUserData;
		} );

		it.each( [ 'decline', 'reject' ] )( 'adds the decline edit tag when the reviewer chooses %s', ( declineRejectWrapper ) => {
			actions.handleDecline( {
				afchText: text,
				declineRejectWrapper: declineRejectWrapper,
				declineReason: [ 'v' ],
				rejectReason: [ 'n' ],
				declineReasonTexts: [ 'not adequately supported by reliable sources' ],
				rejectReasonTexts: [ 'not notable' ]
			} );

			expect( page.edit ).toHaveBeenCalledWith( expect.objectContaining( {
				contents: 'updated wikitext',
				actionTag: 'AFCH-decline'
			} ) );
		} );

		it( 'only notifies usable usernames of a G13 nomination', async () => {
			AFCH.consts.pagename = 'Draft:Example';
			page.rawTitle = 'Draft:Example';
			page.getCreator = () => $.Deferred().resolve( 'Creator' );
			page.getText = () => $.Deferred().resolve( 'Text' );
			page.getLastModifiedDate = () => $.Deferred().resolve( new Date() );
			submission.submitters = [ 'Author', 'MediaWiki:Common.js', 'Foo#}}', 'Creator' ];
			jest.spyOn( AFCH.actions, 'notifyUser' ).mockImplementation( () => {} );
			const logged = new Promise( ( resolve ) => {
				jest.spyOn( AFCH.actions, 'logCSD' ).mockImplementation( resolve );
			} );

			actions.handleG13();

			expect( ( await logged ).usersNotified ).toEqual( [ 'Creator', 'Author' ] );
			expect( AFCH.actions.notifyUser.mock.calls.map( ( call ) => call[ 0 ] ) ).toEqual( [ 'Creator', 'Author' ] );
		} );

		it( 'adds the comment edit tag to the comment edit', () => {
			actions.handleComment( {
				afchText: text,
				commentText: 'A comment'
			} );

			expect( page.edit ).toHaveBeenCalledWith( {
				contents: 'updated wikitext',
				summary: 'Commenting on submission',
				actionTag: 'AFCH-comment'
			} );
		} );
	} );
} );

describe( 'AFCH.SubmissionActions quick actions', () => {
	let originalApi, originalConsts, OriginalPage, laterRevisions, page, submission, redirectEdit, actions;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalConsts = AFCH.consts;
		OriginalPage = AFCH.Page;
		laterRevisions = [];
		AFCH.consts = { user: 'Reviewer' };
		AFCH.api = {
			get: jest.fn( ( request ) => $.Deferred().resolve( { query: { pages: [ {
				revisions: request.rvstart ? laterRevisions : [ { timestamp: '2024-01-01T00:00:00Z' } ]
			} ] } } ) )
		};
		redirectEdit = jest.fn();
		AFCH.Page = function () {
			this.edit = redirectEdit;
		};
		page = {
			rawTitle: 'Draft:Example',
			edit: jest.fn(),
			getText: () => $.Deferred().resolve( '{{AfC submission|d|bio}}\nLead.' )
		};
		submission = { setStatus: jest.fn(), makeWikicode: () => '{{AfC submission|r}}' };
		$( document.body ).append( $( '<div>' ).attr( 'id', 'afchEditConflict' ) );
		actions = new AFCH.SubmissionActions( {
			$afch: $( '<div>' ),
			page: page,
			submission: submission,
			prepareForProcessing: jest.fn()
		} );
	} );

	afterEach( () => {
		$( '#afchEditConflict' ).remove();
		AFCH.api = originalApi;
		AFCH.consts = originalConsts;
		AFCH.Page = OriginalPage;
	} );

	async function waitFor( predicate ) {
		for ( let i = 0; i < 200 && !predicate(); i++ ) {
			await new Promise( ( resolve ) => {
				setTimeout( resolve, 10 );
			} );
		}
	}

	const quickActions = [ [ 'handleCleanup' ], [ 'handleMark' ], [ 'handleAcceptOverRedirect', 'Example' ] ];

	it.each( quickActions )( '%s does not overwrite another user\'s edit', async ( action, ...args ) => {
		laterRevisions = [ { user: 'Other reviewer' } ];
		actions[ action ]( ...args );
		await waitFor( () => $( '#afchEditConflict' ).text() );
		expect( page.edit ).not.toHaveBeenCalled();
		expect( redirectEdit ).not.toHaveBeenCalled();
		expect( $( '#afchEditConflict' ).text() ).toContain( 'Edit conflict!' );
	} );

	it.each( quickActions )( '%s edits the page once when there is no edit conflict', async ( action, ...args ) => {
		actions[ action ]( ...args );
		actions[ action ]( ...args );
		await waitFor( () => page.edit.mock.calls.length );
		expect( page.edit ).toHaveBeenCalledTimes( 1 );
		expect( $( '#afchEditConflict' ).text() ).toBe( '' );
	} );
} );
