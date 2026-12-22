/**
 * Tests for src/js/preferences.js
 */

/* eslint-env jest, node */

const fs = require( 'fs' );
const path = require( 'path' );

describe( 'AFCH.Preferences', () => {
	it( 'enables AfC logging by default but respects a saved preference', () => {
		const get = jest.spyOn( AFCH.userData, 'get' );
		try {
			get.mockReturnValue( {} );
			expect( new AFCH.Preferences().prefStore.logAfc ).toBe( true );

			get.mockReturnValue( { logAfc: false } );
			expect( new AFCH.Preferences().prefStore.logAfc ).toBe( false );
		} finally {
			jest.restoreAllMocks();
		}
	} );

	describe( 'preferences dialog', () => {
		const template = fs.readFileSync( path.join( __dirname, '../src/templates/tpl-preferences.html' ), 'utf8' );
		const originalSpinner = $.createSpinner;
		const originalApi = AFCH.api;
		const key = 'userjs-afch-preferences';
		let request, save, button, dialog, destroy;

		beforeEach( () => {
			request = $.Deferred();
			save = $.Deferred();
			$.createSpinner = () => $( '<div>' );
			AFCH.api = { postWithEditToken: jest.fn().mockReturnValue( save ) };
			window.localStorage.setItem( key, JSON.stringify( { launchLinkPosition: 'p-tb' } ) );
			jest.spyOn( $, 'ajax' ).mockReturnValue( request );
			jest.spyOn( AFCH, 'addDestroyFunction' ).mockImplementation( ( handler ) => {
				destroy = handler;
			} );
			jest.spyOn( mw, 'notify' ).mockImplementation( () => {} );

			const prefs = new AFCH.Preferences();
			prefs.initLink( $( document.body ) );
			button = document.querySelector( '.preferences-link' );
			button.click();
			dialog = document.querySelector( 'dialog.afch-preferences-dialog' );
		} );

		afterEach( () => {
			destroy();
			button.remove();
			AFCH.api = originalApi;
			delete AFCH.userData._optsCache[ key ];
			window.localStorage.removeItem( key );
			$.createSpinner = originalSpinner;
			jest.restoreAllMocks();
		} );

		it( 'loads the deployed template once and prevents saving before it arrives', () => {
			expect( $.ajax ).toHaveBeenCalledWith( expect.objectContaining( {
				url: expect.stringContaining( 'title=MediaWiki:Gadget-afchelper-tpl-preferences.js' ),
				dataType: 'text'
			} ) );
			expect( dialog.open ).toBe( true );
			dialog.querySelector( '.afch-save' ).click();
			expect( AFCH.api.postWithEditToken ).not.toHaveBeenCalled();
			dialog.querySelector( '.afch-close' ).click();
			expect( dialog.open ).toBe( false );
			button.click();
			expect( $.ajax ).toHaveBeenCalledTimes( 1 );
			request.resolve( template );
			expect( dialog.querySelector( '#launchLinkPosition' ).value ).toBe( 'p-tb' );
		} );

		it( 'retries a failed template request on reopen', () => {
			request.reject();
			expect( dialog.querySelector( '.afch-save' ).disabled ).toBe( true );
			dialog.querySelector( '.afch-cancel' ).click();
			$.ajax.mockReturnValue( $.Deferred().resolve( template ) );
			button.click();
			expect( $.ajax ).toHaveBeenCalledTimes( 2 );
			expect( dialog.querySelector( '.afch-save' ).disabled ).toBe( false );
		} );

		it( 'discards edits on cancel and reuses the cached template', () => {
			request.resolve( template );
			dialog.querySelector( '#logAfc' ).click();
			dialog.querySelector( '.afch-cancel' ).click();
			expect( dialog.open ).toBe( false );
			expect( AFCH.api.postWithEditToken ).not.toHaveBeenCalled();

			button.click();
			expect( dialog.open ).toBe( true );
			expect( dialog.querySelector( '#logAfc' ).checked ).toBe( true );
			expect( $.ajax ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'saves once, closes on success and displays the saved values on reopen', () => {
			request.resolve( template );
			dialog.querySelector( '#logAfc' ).click();
			dialog.querySelector( '#launchLinkPosition' ).value = 'p-cactions';
			dialog.querySelector( '.afch-save' ).click();
			dialog.querySelector( '.afch-save' ).click();
			expect( AFCH.api.postWithEditToken ).toHaveBeenCalledTimes( 1 );
			expect( dialog.open ).toBe( true );
			save.resolve();
			expect( AFCH.userData.get( 'preferences' ) ).toEqual( expect.objectContaining( {
				logAfc: false,
				launchLinkPosition: 'p-cactions'
			} ) );
			expect( dialog.open ).toBe( false );
			expect( mw.notify ).toHaveBeenCalledTimes( 1 );

			button.click();
			expect( dialog.querySelector( '#logAfc' ).checked ).toBe( false );
			expect( dialog.querySelector( '#launchLinkPosition' ).value ).toBe( 'p-cactions' );
		} );

		it( 'keeps edits available for retry after a failed save', () => {
			request.resolve( template );
			dialog.querySelector( '#autoOpen' ).click();
			dialog.querySelector( '.afch-save' ).click();
			save.reject();
			expect( AFCH.userData.get( 'preferences' ) ).toEqual( { launchLinkPosition: 'p-tb' } );
			expect( dialog.open ).toBe( true );
			expect( dialog.querySelector( '#autoOpen' ).checked ).toBe( true );
			expect( dialog.querySelector( '.afch-save' ).disabled ).toBe( false );
			expect( mw.notify ).not.toHaveBeenCalled();
		} );
	} );
} );
