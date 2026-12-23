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
