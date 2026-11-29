/**
 * Tests for src/js/submission-forms.js
 */

/* eslint-env jest */

describe( 'AFCH.SubmissionForms', () => {
	it.each( [ true, false ] )( 'preserves the Teahouse invitation state when notification initially is %s', ( initiallyNotify ) => {
		const originalChosen = $.fn.chosen;
		$.fn.chosen = function () {
			return this;
		};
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
			$.fn.chosen = originalChosen;
			jest.restoreAllMocks();
		}
	} );

	describe( 'accept options', () => {
		let originalPage, originalApi, originalChosen, $panel, forms, loadView, wikiProjectSuffix;

		beforeEach( () => {
			originalPage = AFCH.Page;
			originalApi = AFCH.api;
			originalChosen = $.fn.chosen;
			wikiProjectSuffix = '_chosen';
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
			$.fn.chosen = function () {
				return this.each( function () {
					const $select = $( this );
					if ( !$select.is( '#newWikiProjects, #newCategories' ) ) {
						return;
					}
					const suffix = this.id === 'newWikiProjects' ? wikiProjectSuffix : '_chosen';
					const $chosen = $( '<div>' ).attr( 'id', this.id + suffix )
						.append(
							$( '<input>' ),
							$( '<ul>' ).addClass( 'selected' ),
							$( '<ul>' ).append( $( '<li>' ).addClass( 'no-results' ) )
						)
						.insertAfter( $select );
					const render = () => {
						$chosen.find( '.selected' ).empty().append(
							$select.children( ':selected' ).map( function () {
								return $( '<li>' ).text( this.text )[ 0 ];
							} ).get()
						);
					};
					$select.on( 'chosen:updated', render );
					render();
				} );
			};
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
				callback();
			} );
			forms = new AFCH.SubmissionForms( {
				$afch: $panel,
				page: {
					getText: () => $.Deferred().resolve( 'Lead.' ),
					getCategories: () => $.Deferred().resolve( [ 'Zebra', 'apple' ] ),
					getShortDescription: () => $.Deferred().resolve( '' )
				},
				submission: { shortTitle: 'Example' },
				loadView: loadView
			} );
		} );

		afterEach( () => {
			jest.restoreAllMocks();
			AFCH.Page = originalPage;
			AFCH.api = originalApi;
			$.fn.chosen = originalChosen;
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

		it( 'sorts initial options and selections, and reorders selections when chosen', async () => {
			await showAcceptOptions();
			expect( texts( '#newWikiProjects option' ) ).toEqual( [ 'apple', 'banana', 'Zebra' ] );
			expect( texts( '#newWikiProjects_chosen .selected li' ) ).toEqual( [ 'apple', 'Zebra' ] );
			expect( texts( '#newCategories_chosen .selected li' ) ).toEqual( [ 'apple', 'Zebra' ] );

			$panel.find( '#newWikiProjects option' ).eq( 1 ).prop( 'selected', true );
			$panel.find( '#newWikiProjects' ).trigger( 'change' );
			expect( texts( '#newWikiProjects_chosen .selected li' ) ).toEqual( [ 'apple', 'banana', 'Zebra' ] );
		} );

		it.each( [ '_chosen', '_chzn' ] )( 'sorts manually added WikiProjects with %s container', async ( suffix ) => {
			wikiProjectSuffix = suffix;
			await showAcceptOptions();
			const container = '#newWikiProjects' + suffix;
			$panel.find( container + ' input' ).val( 'Blue' ).trigger( 'keyup' );
			$panel.find( container + ' .no-results a' ).trigger( 'click' );
			expect( texts( '#newWikiProjects option' ) ).toEqual( [ 'apple', 'banana', 'Blue', 'Zebra' ] );
			expect( texts( container + ' .selected li' ) ).toEqual( [ 'apple', 'Blue', 'Zebra' ] );
		} );

		it( 'sorts category suggestions and selections after adding one', async () => {
			await showAcceptOptions();
			$panel.find( '#newCategories_chosen input' ).val( 'a' ).trigger( 'keyup' );
			expect( texts( '#newCategories option' ) ).toEqual( [ 'alpha', 'apple', 'Beta', 'Zebra', 'Zulu' ] );
			$panel.find( '#newCategories option' ).filter( function () {
				return this.value === 'Beta';
			} ).prop( 'selected', true );
			$panel.find( '#newCategories' ).trigger( 'change' );
			expect( texts( '#newCategories_chosen .selected li' ) ).toEqual( [ 'apple', 'Beta', 'Zebra' ] );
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
