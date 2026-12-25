/**
 * Tests for src/js/submission-forms.js
 */

/* eslint-env jest */

describe( 'AFCH.SubmissionForms', () => {
	it.each( [ true, false ] )( 'preserves the Teahouse invitation state when notification initially is %s', ( initiallyNotify ) => {
		jest.spyOn( AFCH.userData, 'get' ).mockReturnValue( false );
		const $notify = $( '<input>' ).attr( { type: 'checkbox', id: 'declineNotifyUser' } ).prop( 'checked', initiallyNotify );
		const $invite = $( '<input>' ).attr( { type: 'checkbox', id: 'inviteToTeahouse' } ).prop( 'checked', true );
		const $inviteWrapper = $( '<div>' ).attr( 'id', 'inviteToTeahouseWrapper' ).append( $invite );
		const $panel = $( '<div>' ).append( $notify, $inviteWrapper ).appendTo( document.body );
		const forms = new AFCH.SubmissionForms( {
			$afch: $panel,
			page: {},
			submission: {},
			loadView: ( name, data, callback ) => callback()
		} );

		try {
			forms.showDeclineOptions();
			expect( $inviteWrapper.hasClass( 'hidden' ) ).toBe( !initiallyNotify );
			expect( $invite.prop( 'checked' ) ).toBe( true );
			$notify.prop( 'checked', false ).trigger( 'change' );
			expect( $inviteWrapper.hasClass( 'hidden' ) ).toBe( true );
			expect( $invite.prop( 'checked' ) ).toBe( true );
			$notify.prop( 'checked', true ).trigger( 'change' );
			expect( $inviteWrapper.hasClass( 'hidden' ) ).toBe( false );
			expect( $invite.prop( 'checked' ) ).toBe( true );
			$invite.prop( 'checked', false );
			$notify.prop( 'checked', false ).trigger( 'change' );
			expect( $inviteWrapper.hasClass( 'hidden' ) ).toBe( true );
			expect( $invite.prop( 'checked' ) ).toBe( false );
			$notify.prop( 'checked', true ).trigger( 'change' );
			expect( $inviteWrapper.hasClass( 'hidden' ) ).toBe( false );
			expect( $invite.prop( 'checked' ) ).toBe( false );
		} finally {
			$panel.remove();
			jest.restoreAllMocks();
		}
	} );

	describe( 'submit options', () => {
		let originalApi, $panel, requests;

		beforeEach( () => {
			jest.useFakeTimers();
			originalApi = AFCH.api;
			requests = [];
			AFCH.api = {
				get: jest.fn( ( params ) => {
					const request = $.Deferred();
					requests.push( { name: params.ususers, request } );
					return request;
				} )
			};
			$panel = $( '<div>' ).appendTo( document.body );
			const forms = new AFCH.SubmissionForms( {
				$afch: $panel,
				page: {},
				submission: { submitters: [ 'Previous' ] },
				loadView: ( name, data, callback ) => {
					$panel.append(
						$( '<select>' ).attr( 'id', 'submitType' ).append(
							$( '<option>' ).val( 'self' ), $( '<option>' ).val( 'other' )
						),
						$( '<div>' ).attr( 'id', 'submitterNameWrapper' ).append(
							$( '<input>' ).attr( 'id', 'submitterName' )
						),
						$( '<div>' ).attr( 'id', 'submitterNameStatus' ),
						$( '<button>' ).attr( 'id', 'afchSubmitForm' )
					);
					callback();
				}
			} );
			forms.showSubmitOptions();
			$( '#submitType' ).val( 'other' ).trigger( 'change' );
		} );

		afterEach( () => {
			jest.useRealTimers();
			AFCH.api = originalApi;
			$panel.remove();
		} );

		function type( value ) {
			$( '#submitterName' ).val( value ).trigger( 'keyup' );
		}

		it( 'checks the user once after typing pauses', () => {
			type( 'F' );
			type( 'Fo' );
			type( 'Foo' );
			expect( AFCH.api.get ).not.toHaveBeenCalled();
			jest.advanceTimersByTime( 500 );
			expect( AFCH.api.get ).toHaveBeenCalledTimes( 1 );
			expect( requests[ 0 ].name ).toBe( 'Foo' );
		} );

		it( 'ignores a late response for a name that was since changed', () => {
			type( 'Fo' );
			jest.advanceTimersByTime( 500 );
			type( 'Foo' );
			requests[ 0 ].request.resolve( { query: { users: [ { name: 'Fo', missing: '' } ] } } );
			expect( $( '#submitterName' ).hasClass( 'bad-input' ) ).toBe( false );
			expect( $( '#afchSubmitForm' ).hasClass( 'disabled' ) ).toBe( false );
		} );

		it( 'disables submitting for a missing user', () => {
			type( 'Nobody' );
			jest.advanceTimersByTime( 500 );
			requests[ 0 ].request.resolve( { query: { users: [ { name: 'Nobody', missing: '' } ] } } );
			expect( $( '#submitterName' ).hasClass( 'bad-input' ) ).toBe( true );
			expect( $( '#afchSubmitForm' ).hasClass( 'disabled' ) ).toBe( true );
		} );

		it( 'does not duplicate checks after changing the submit type repeatedly', () => {
			$( '#submitType' ).val( 'self' ).trigger( 'change' );
			$( '#submitType' ).val( 'other' ).trigger( 'change' );
			type( 'Foo' );
			jest.advanceTimersByTime( 500 );
			expect( AFCH.api.get ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	describe( 'accept options', () => {
		let originalPage, originalApi, $panel, forms, loadView, pageText, handleAccept;

		beforeEach( () => {
			originalPage = AFCH.Page;
			originalApi = AFCH.api;
			pageText = 'Lead.';
			handleAccept = jest.fn();
			$panel = $( '<div>' ).appendTo( document.body );
			AFCH.Page = function () {
				this.getTemplates = () => $.Deferred().resolve( [
					{ target: 'WikiProject Zebra' }, { target: 'WikiProject apple' }
				] );
			};
			AFCH.api = {
				getCategoriesByPrefix: jest.fn( () => $.Deferred().resolve( [ 'Zulu', 'alpha', 'Beta' ] ) )
			};
			jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( [
				{ displayName: 'Zebra', templateName: 'WikiProject Zebra' },
				{ displayName: 'banana', templateName: 'WikiProject banana' }
			] );
			loadView = jest.fn( ( name, data, callback ) => {
				const $projects = $( '<select>' ).attr( 'id', 'newWikiProjects' ).prop( 'multiple', true ).appendTo( $panel );
				data.wikiProjects.forEach( ( project ) => {
					$( '<option>' ).val( project.templateName ).text( project.displayName )
						.prop( 'selected', project.alreadyOnPage ).appendTo( $projects );
				} );
				const $categories = $( '<select>' ).attr( 'id', 'newCategories' ).prop( 'multiple', true ).appendTo( $panel );
				data.categories.forEach( ( category ) => {
					$( '<option>' ).val( category ).text( category ).prop( 'selected', true ).appendTo( $categories );
				} );
				$( '<input>' ).attr( 'id', 'subjectName' ).appendTo( $panel );
				callback();
			} );
			forms = new AFCH.SubmissionForms( {
				$afch: $panel,
				page: {
					getText: () => $.Deferred().resolve( pageText ),
					getCategories: () => $.Deferred().resolve( [ 'Zebra', 'apple' ] ),
					getShortDescription: () => $.Deferred().resolve( '' )
				},
				submission: { shortTitle: 'Example' },
				loadView: loadView,
				checkForEditConflict: () => $.Deferred().resolve( false ),
				prepareForProcessing: jest.fn(),
				handleAccept: handleAccept
			} );
		} );

		afterEach( () => {
			jest.useRealTimers();
			jest.restoreAllMocks();
			AFCH.Page = originalPage;
			AFCH.api = originalApi;
			$panel.remove();
		} );

		async function showAcceptOptions() {
			await new Promise( ( resolve, reject ) => {
				const render = loadView.getMockImplementation();
				loadView.mockImplementation( ( ...args ) => {
					try {
						render( ...args );
						resolve();
					} catch ( error ) {
						reject( error );
					}
				} );
				forms.showAcceptOptions();
			} );
		}

		function texts( selector ) {
			return $panel.find( selector ).map( function () {
				return $( this ).text();
			} ).get();
		}

		it( 'includes stub tags even when StubSorter adds its select after the form loads', async () => {
			$( '<button>' ).attr( 'id', 'afchSubmitForm' ).appendTo( $panel );
			await showAcceptOptions();
			$( '<select>' ).attr( 'id', 'stub-sorter-select' ).prop( 'multiple', true )
				.append( new Option( 'Example', 'Example-stub', true, true ) ).appendTo( $panel );
			const submitted = new Promise( ( resolve ) => {
				handleAccept.mockImplementation( resolve );
			} );
			$( '#afchSubmitForm' ).trigger( 'click' );
			expect( ( await submitted )[ 'stub-sorter-select' ] ).toEqual( [ 'Example-stub' ] );
		} );

		it( 'keeps initial and updated selections in alphabetical order', async () => {
			await showAcceptOptions();
			expect( texts( '#newWikiProjects option' ) ).toEqual( [ 'apple', 'banana', 'Zebra' ] );
			expect( texts( '#newWikiProjects + .afch-multiselect button' ) ).toEqual( [ 'apple', 'Zebra' ] );
			expect( texts( '#newCategories + .afch-multiselect button' ) ).toEqual( [ 'apple', 'Zebra' ] );

			$panel.find( '#newWikiProjects option' ).eq( 1 ).prop( 'selected', true );
			$panel.find( '#newWikiProjects' ).trigger( 'change' );
			expect( texts( '#newWikiProjects + .afch-multiselect button' ) ).toEqual( [ 'apple', 'banana', 'Zebra' ] );
		} );

		it( 'filters projects and uses the underlying template name for selections', async () => {
			await showAcceptOptions();
			const $input = $( '#newWikiProjects-search' ).trigger( 'focus' ).val( 'NAN' ).trigger( 'input' );
			expect( texts( '#newWikiProjects-search-list [role=option]' ) ).toEqual( [ 'banana' ] );
			expect( texts( '#newWikiProjects-search-list mark' ) ).toEqual( [ 'nan' ] );
			$input.trigger( $.Event( 'keydown', { key: 'Enter' } ) );
			expect( $( '#newWikiProjects' ).val() ).toEqual( [ 'WikiProject apple', 'WikiProject banana', 'WikiProject Zebra' ] );
			$( 'button[aria-label="Remove banana"]' ).trigger( 'click' );
			expect( $( '#newWikiProjects' ).val() ).toEqual( [ 'WikiProject apple', 'WikiProject Zebra' ] );
		} );

		it( 'adds an unlisted WikiProject as plain text and prevents duplicates', async () => {
			await showAcceptOptions();
			const $input = $( '#newWikiProjects-search' ).trigger( 'focus' ).val( 'Blue <b>Sky</b>' ).trigger( 'input' );
			const $list = $( '#newWikiProjects-search-list' );
			expect( $list.find( 'mark' ).text() ).toBe( 'Blue <b>Sky</b>' );
			expect( $list.find( 'b' ) ).toHaveLength( 0 );
			$list.find( '[role=option]' ).trigger( 'click' );
			expect( texts( '#newWikiProjects option' ) ).toEqual( [ 'apple', 'banana', 'Blue <b>Sky</b>', 'Zebra' ] );
			expect( texts( '#newWikiProjects + .afch-multiselect button' ) ).toEqual( [ 'apple', 'Blue <b>Sky</b>', 'Zebra' ] );
			$input.val( 'blue <b>sky</b>' ).trigger( 'input' );
			expect( $list.find( '[role=option]' ) ).toHaveLength( 0 );
		} );

		it.each( [
			{ name: 'colon syntax', text: 'Lead.\n{{DEFAULTSORT:Doe, John}}\n{{DEFAULTSORT:Roe, Jane}}', expected: 'Doe, John' },
			{ name: 'pipe syntax', text: 'Lead.\n{{DEFAULTSORT|Doe, John}}', expected: 'Doe, John' },
			{ name: 'two-word title fallback', text: 'Lead.', expected: 'Example, Jane' }
		] )( 'prefills the subject name from $name', async ( { text, expected } ) => {
			pageText = text;
			forms = new AFCH.SubmissionForms( {
				$afch: $panel,
				page: {
					getText: () => $.Deferred().resolve( pageText ),
					getCategories: () => $.Deferred().resolve( [] ),
					getShortDescription: () => $.Deferred().resolve( '' )
				},
				submission: { shortTitle: 'Jane Example' },
				loadView: loadView
			} );
			await showAcceptOptions();
			expect( $panel.find( '#subjectName' ).val() ).toBe( expected );
		} );

		it( 'sorts category suggestions and selections after adding one', async () => {
			await showAcceptOptions();
			jest.useFakeTimers();
			const $input = $( '#newCategories-search' ).trigger( 'focus' ).val( 'a' ).trigger( 'input' );
			$input.val( 'al' ).trigger( 'input' );
			expect( AFCH.api.getCategoriesByPrefix ).not.toHaveBeenCalled();
			jest.advanceTimersByTime( 500 );
			expect( AFCH.api.getCategoriesByPrefix ).toHaveBeenCalledTimes( 1 );
			expect( AFCH.api.getCategoriesByPrefix ).toHaveBeenCalledWith( 'al' );
			expect( texts( '#newCategories option' ) ).toEqual( [ 'alpha', 'apple', 'Beta', 'Zebra', 'Zulu' ] );
			expect( texts( '#newCategories-search-list mark' ) ).toEqual( [ 'al' ] );
			$( '#newCategories-search-list [role=option]' ).eq( 1 ).trigger( 'click' );
			expect( texts( '#newCategories + .afch-multiselect button' ) ).toEqual( [ 'apple', 'Beta', 'Zebra' ] );
		} );

		it( 'filters the previous category suggestions while fetching new ones', async () => {
			await showAcceptOptions();
			jest.useFakeTimers();
			const next = $.Deferred();
			AFCH.api.getCategoriesByPrefix.mockReturnValueOnce( $.Deferred().resolve( [ 'Alps', 'Asia' ] ) )
				.mockReturnValueOnce( next );
			const $input = $( '#newCategories-search' ).trigger( 'focus' ).val( 'a' ).trigger( 'input' );
			const options = '#newCategories-search-list [role=option]';
			expect( $input.attr( 'aria-expanded' ) ).toBe( 'false' );
			jest.advanceTimersByTime( 500 );
			expect( texts( options ) ).toEqual( [ 'Alps', 'Asia' ] );

			$input.val( 'al' ).trigger( 'input' );
			expect( texts( options ) ).toEqual( [ 'Alps' ] );
			expect( texts( '#newCategories-search-list mark' ) ).toEqual( [ 'Al' ] );
			jest.advanceTimersByTime( 500 );
			expect( AFCH.api.getCategoriesByPrefix ).toHaveBeenLastCalledWith( 'al' );
			expect( texts( options ) ).toEqual( [ 'Alps' ] );
			next.resolve( [ 'Alps', 'Alaska' ] );
			expect( texts( options ) ).toEqual( [ 'Alaska', 'Alps' ] );
		} );

		it( 'selects the hovered category on Enter, even after suggestions refresh', async () => {
			await showAcceptOptions();
			jest.useFakeTimers();
			AFCH.api.getCategoriesByPrefix.mockReturnValueOnce( $.Deferred().resolve( [ 'Alaska', 'Alps' ] ) )
				.mockReturnValueOnce( $.Deferred().resolve( [ 'Alabama', 'Alaska', 'Alps' ] ) );
			const $input = $( '#newCategories-search' ).trigger( 'focus' ).val( 'a' ).trigger( 'input' );
			const $list = $( '#newCategories-search-list' );
			jest.advanceTimersByTime( 500 );
			expect( $list.find( '[aria-selected=true]' ).text() ).toBe( 'Alaska' );
			$input.val( 'al' ).trigger( 'input' );
			$list.find( 'mark' ).last().trigger( 'mousemove' );
			expect( $list.find( '[aria-selected=true]' ).text() ).toBe( 'Alps' );
			expect( $input.attr( 'aria-activedescendant' ) ).toBe( $list.find( '[role=option]' ).last().attr( 'id' ) );
			jest.advanceTimersByTime( 500 );
			expect( $list.find( '[aria-selected=true]' ).text() ).toBe( 'Alps' );
			$input.trigger( $.Event( 'keydown', { key: 'Enter' } ) );
			expect( $( '#newCategories' ).val() ).toEqual( [ 'Alps', 'apple', 'Zebra' ] );
		} );

		it( 'ignores stale category responses and does not duplicate existing selections', async () => {
			await showAcceptOptions();
			jest.useFakeTimers();
			const first = $.Deferred(), second = $.Deferred();
			AFCH.api.getCategoriesByPrefix.mockReturnValueOnce( first ).mockReturnValueOnce( second );
			const $input = $( '#newCategories-search' ).trigger( 'focus' ).val( 'a' ).trigger( 'input' );
			jest.advanceTimersByTime( 500 );
			$input.val( 'ap' ).trigger( 'input' );
			jest.advanceTimersByTime( 500 );
			second.resolve( [ 'apple', 'apricot' ] );
			first.resolve( [ 'apartment', 'alpha' ] );
			expect( texts( '#newCategories-search-list [role=option]' ) ).toEqual( [ 'apricot' ] );
			expect( texts( '#newCategories option' ) ).toEqual( [ 'apple', 'apricot', 'Zebra' ] );
		} );

		it( 'keeps the menu closed when suggestions arrive after Escape', async () => {
			await showAcceptOptions();
			jest.useFakeTimers();
			const request = $.Deferred();
			AFCH.api.getCategoriesByPrefix.mockReturnValue( request );
			const $input = $( '#newCategories-search' ).trigger( 'focus' ).val( 'a' ).trigger( 'input' );
			jest.advanceTimersByTime( 500 );
			$input.trigger( $.Event( 'keydown', { key: 'Escape' } ) );
			request.resolve( [ 'alpha' ] );
			expect( $input.attr( 'aria-expanded' ) ).toBe( 'false' );
			expect( texts( '#newCategories option' ) ).toEqual( [ 'apple', 'Zebra' ] );
		} );
	} );

	it( 'loads the comment form and submits its input data', async () => {
		document.body.innerHTML = '';
		const $submitButton = $( '<button>' ).attr( 'id', 'afchSubmitForm' ),
			$input = $( '<input>' ).attr( 'id', 'commentExtra' ).addClass( 'afch-input' ).val( 'test value' ),
			$panel = $( '<div>' ).append( $submitButton, $input ).appendTo( document.body ),
			page = { getText: jest.fn( () => $.Deferred().resolve( 'Draft text' ) ) },
			loadView = jest.fn(),
			prepareForProcessing = jest.fn(),
			checkForEditConflict = jest.fn( () => $.Deferred().resolve( false ) ),
			handleComment = jest.fn(),
			forms = new AFCH.SubmissionForms( {
				$afch: $panel,
				page: page,
				submission: { submitters: [] },
				loadView: loadView,
				prepareForProcessing: prepareForProcessing,
				checkForEditConflict: checkForEditConflict,
				showEditConflictMessage: jest.fn(),
				handleAccept: jest.fn(),
				handleAcceptOverRedirect: jest.fn(),
				handleDecline: jest.fn(),
				handleComment: handleComment,
				handleSubmit: jest.fn(),
				handlePostponeG13: jest.fn()
			} );

		forms.showCommentOptions();
		expect( loadView ).toHaveBeenCalledWith( 'comment', {} );
		expect( $submitButton.css( 'display' ) ).toBe( 'none' );

		$submitButton.trigger( 'click' );
		await new Promise( ( resolve ) => {
			setTimeout( resolve, 0 );
		} );

		expect( prepareForProcessing ).toHaveBeenCalledTimes( 1 );
		expect( handleComment ).toHaveBeenCalledWith( expect.objectContaining( {
			afchText: expect.any( AFCH.Text ),
			commentExtra: 'test value'
		} ) );
	} );
} );

describe( 'AFCH.SubmissionForms submitting as someone else', () => {
	const createSubmissionForm = require( './helpers/submission-form.js' );

	it( 'requires a username', () => {
		const { $panel, forms, restore } = createSubmissionForm();
		try {
			forms.showSubmitOptions();
			const isDisabled = () => $panel.find( '#afchSubmitForm' ).hasClass( 'disabled' );
			expect( isDisabled() ).toBe( false );
			$panel.find( '#submitType' ).val( 'other' ).trigger( 'change' );
			expect( isDisabled() ).toBe( true );
			$panel.find( '#submitterName' ).val( 'Example' ).trigger( 'keyup' );
			expect( isDisabled() ).toBe( false );
			$panel.find( '#submitterName' ).val( ' ' ).trigger( 'keyup' );
			expect( isDisabled() ).toBe( true );
			$panel.find( '#submitType' ).val( 'self' ).trigger( 'change' );
			expect( isDisabled() ).toBe( false );
		} finally {
			restore();
		}
	} );
} );
