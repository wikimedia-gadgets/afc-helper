/**
 * Tests for src/js/core.js
 */

/* eslint-env jest */

describe( 'AFCH.msg', () => {
	it( 'returns a placeholder for missing messages and substitutes every match', () => {
		AFCH.msg.store.coreTestGreeting = 'Hello $name, welcome $name!';

		expect( AFCH.msg.get( 'missingCoreTestMessage' ) ).toBe( '<missingCoreTestMessage>' );
		expect( AFCH.msg.get( 'coreTestGreeting', { $name: 'Alex' } ) )
			.toBe( 'Hello Alex, welcome Alex!' );
	} );

	it( 'sets messages individually or in a batch', () => {
		AFCH.msg.set( 'coreTestSingleMessage', 'Single' );
		AFCH.msg.set( {
			coreTestBatchMessageOne: 'First',
			coreTestBatchMessageTwo: 'Second'
		} );

		expect( AFCH.msg.get( 'coreTestSingleMessage' ) ).toBe( 'Single' );
		expect( AFCH.msg.get( 'coreTestBatchMessageOne' ) ).toBe( 'First' );
		expect( AFCH.msg.get( 'coreTestBatchMessageTwo' ) ).toBe( 'Second' );
	} );
} );

describe( 'AFCH.userData.set', () => {
	const originalApi = AFCH.api;
	const key = 'userjs-afch-test';
	let request;

	beforeEach( () => {
		request = $.Deferred();
		AFCH.api = { postWithEditToken: jest.fn().mockReturnValue( request ) };
		window.localStorage.setItem( key, JSON.stringify( 'previous' ) );
	} );

	afterEach( () => {
		AFCH.api = originalApi;
		delete AFCH.userData._optsCache[ key ];
		window.localStorage.removeItem( key );
	} );

	it( 'updates both caches only after the API confirms the save', () => {
		AFCH.userData.set( 'test', 'updated' );
		expect( AFCH.userData.get( 'test' ) ).toBe( 'previous' );
		request.resolve();
		expect( window.localStorage.getItem( key ) ).toBe( JSON.stringify( 'updated' ) );
		window.localStorage.removeItem( key );
		expect( AFCH.userData.get( 'test' ) ).toBe( 'updated' );
	} );

	it( 'propagates API errors and keeps the last saved value', () => {
		const fail = jest.fn();
		AFCH.userData.set( 'test', 'updated' ).fail( fail );
		request.reject( 'failed' );
		expect( fail ).toHaveBeenCalledWith( 'failed' );
		expect( AFCH.userData.get( 'test' ) ).toBe( 'previous' );
		expect( window.localStorage.getItem( key ) ).toBe( JSON.stringify( 'previous' ) );
	} );
} );

describe( 'AFCH.Views and AFCH.Viewer', () => {
	it( 'loads and renders named templates with data', () => {
		const views = new AFCH.Views(
			'<!-- greeting -->\nHello {{name}}!<!-- /greeting -->' +
			'<!-- farewell -->\nGoodbye {{name}}.<!-- /farewell -->'
		);

		expect( views.renderView( 'greeting', { name: 'Alex' } ).text() ).toBe( 'Hello Alex!' );
		expect( views.renderView( 'farewell', { name: 'Alex' } ).text() ).toBe( 'Goodbye Alex.' );
	} );

	it( 'escapes text and renders sections as DOM nodes', () => {
		const views = new AFCH.Views();
		views.setView( 'list', '<ul>{{#items}}<li>{{.}}</li>{{/items}}{{^items}}<li>Empty</li>{{/items}}</ul>' );

		const $list = views.renderView( 'list', { items: [ '<b>A</b>', 'B & C' ] } );
		expect( $list.find( 'li' ) ).toHaveLength( 2 );
		expect( $list.find( 'b' ) ).toHaveLength( 0 );
		expect( $list.find( 'li' ).first().text() ).toBe( '<b>A</b>' );
		expect( views.renderView( 'list', { items: [] } ).text() ).toBe( 'Empty' );
	} );

	it( 'restores the previously loaded view', () => {
		const views = new AFCH.Views();
		views.setView( 'first', 'First view' );
		views.setView( 'second', 'Second view' );
		const viewer = new AFCH.Viewer( views, $( '<div>' ).text( 'Initial view' ) );

		viewer.loadView( 'first' );
		viewer.loadView( 'second' );
		expect( viewer.$element.text() ).toBe( 'Second view' );

		viewer.loadPrevious();
		expect( viewer.$element.text() ).toBe( 'First view' );
	} );
} );

describe( 'AFCH.msg.get() substitutions', () => {
	it( 'inserts values literally', () => {
		AFCH.msg.set( 'coreTestLiteral', '[$1] [$2] [$1]' );
		expect( AFCH.msg.get( 'coreTestLiteral', { $1: "a$'b$&$2", $2: 'c$1' } ) )
			.toBe( "[a$'b$&$2] [c$1] [a$'b$&$2]" );
	} );

	it( 'does not confuse $1 and $10', () => {
		AFCH.msg.set( 'coreTestTen', '$1 $10' );
		expect( AFCH.msg.get( 'coreTestTen', { $1: 'one', $10: 'ten' } ) ).toBe( 'one ten' );
		expect( AFCH.msg.get( 'coreTestTen', {} ) ).toBe( '$1 $10' );
	} );
} );

describe( 'AFCH.status.Element', () => {
	let originalApi, originalPrefs, originalConsts;

	beforeEach( () => {
		originalApi = AFCH.api;
		originalPrefs = AFCH.prefs;
		originalConsts = AFCH.consts;
		AFCH.prefs = {};
		AFCH.consts = { pagelink: '/wiki/Draft:Example', tag: 'AFCH' };
		$( '<div>' ).attr( 'id', 'mw-content-text' ).appendTo( document.body );
		AFCH.status.init();
	} );

	afterEach( () => {
		AFCH.api = originalApi;
		AFCH.prefs = originalPrefs;
		AFCH.consts = originalConsts;
		AFCH.status.$container = false;
		$( document.body ).empty();
	} );

	function getAttributeNames() {
		return $( '#afchStatus a' ).get().map( ( link ) => link.getAttributeNames() );
	}

	it.each( [
		"MediaWiki:X$' onmouseover=alert(1) y",
		'MediaWiki:X$` onmouseover=alert(1) y',
		'MediaWiki:X$& onmouseover=alert(1) y',
		'MediaWiki:X$2 onmouseover=alert(1) y'
	] )( 'does not let a page title add attributes when saving fails: %s', ( title ) => {
		AFCH.api = { postWithEditToken: () => $.Deferred().reject( 'protectednamespace-interface' ) };

		AFCH.actions.editPage( title, { contents: 'Text' } );

		expect( getAttributeNames() ).toEqual( [ [ 'href', 'id', 'title', 'target' ] ] );
		expect( $( '#afchStatus' ).text() ).toBe( 'Error while saving ' + title + ': "protectednamespace-interface"' );
	} );

	it( 'does not expand placeholders in one title with another title', () => {
		AFCH.api = { postWithEditToken: () => $.Deferred().reject( 'articleexists' ) };

		AFCH.actions.movePage( "Draft:A$2$'", 'B$1$`', 'Reason' );

		expect( getAttributeNames() ).toHaveLength( 2 );
		expect( $( '#afchStatus' ).text() ).toBe( "Error moving Draft:A$2$' to B$1$`: \"articleexists\"" );
	} );

	it( 'shows HTML in API errors as plain text', () => {
		AFCH.api = { postWithEditToken: () => $.Deferred().resolve( { edit: { result: 'Failure', info: '<img src=x>' } } ) };

		AFCH.actions.editPage( 'Example', { contents: 'Text' } );

		expect( $( '#afchStatus img' ) ).toHaveLength( 0 );
		expect( $( '#afchStatus' ).text() ).toContain( '<img src=x>' );
	} );

	it( 'inserts jQuery objects as HTML and strings as text', () => {
		// eslint-disable-next-line no-new
		new AFCH.status.Element( '$1 $2', { $1: $( '<b>' ).text( 'bold' ), $2: '<i>' } );

		expect( $( '#afchStatus li' ).html() ).toBe( '<b>bold</b> &lt;i&gt;' );
	} );
} );
