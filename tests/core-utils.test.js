/**
 * Tests for src/js/core-utils.js
 */

/* eslint-env jest */

describe( 'AFCH.getAndDelete', () => {
	it( 'returns the property value and removes the property', () => {
		const object = { value: 'stored' };

		expect( AFCH.getAndDelete( object, 'value' ) ).toBe( 'stored' );
		expect( object ).toEqual( {} );
	} );
} );

describe( 'AFCH.removeFromArray', () => {
	it( 'removes every matching value and preserves other values', () => {
		const values = [ 'keep', 'remove', 'remove', 'also keep' ];

		AFCH.removeFromArray( values, 'remove' );

		expect( values ).toEqual( [ 'keep', 'also keep' ] );
	} );
} );

describe( 'AFCH.getFormValues', () => {
	it( 'returns checkbox state and selected values and labels', () => {
		const $checkbox = $( '<input>' ).attr( 'type', 'checkbox' ).attr( 'id', 'enabled' ).prop( 'checked', true ),
			$select = $( '<select>' ).attr( 'id', 'status' )
				.append( $( '<option>' ).val( 'draft' ).text( 'Draft' ).prop( 'selected', true ) )
				.append( $( '<option>' ).val( 'submitted' ).text( 'Submitted' ) ),
			$form = $( '<div>' ).append( $checkbox, $select );

		expect( AFCH.getFormValues( $form.find( 'input, select' ) ) ).toEqual( {
			enabled: true,
			status: 'draft',
			statusTexts: [ 'Draft' ]
		} );
	} );
} );

describe( 'AFCH.makeLinkElementToCategory', () => {
	it.each( [
		[ 'keeps the link if there are pages', { categoryinfo: { pages: 5 } }, 1, 'random submission (5)' ],
		[ 'removes the link if there are no pages', { categoryinfo: { pages: 0 } }, 0, 'random submission (0)' ],
		[ 'removes the link if there is no category info', {}, 0, 'random submission (0)' ]
	] )( '%s', ( name, page, expectedLinks, expectedText ) => {
		const originalApi = AFCH.api,
			response = $.Deferred(),
			$container = $( '<div>' ).appendTo( document.body );
		AFCH.api = { get: () => response };
		try {
			// The status log also inserts the link as HTML
			$container.html( AFCH.jQueryToHtml( AFCH.makeLinkElementToCategory( 'AfC pending submissions by age/0 days ago', 'random submission' ) ) );
			response.resolve( { query: { pages: { 1: page } } } );
			expect( $container.find( 'a' ) ).toHaveLength( expectedLinks );
			expect( $container.text() ).toBe( expectedText );
		} finally {
			$container.remove();
			AFCH.api = originalApi;
		}
	} );
} );
