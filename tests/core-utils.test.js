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

describe( 'AFCH.parseForTimestamp', () => {
	afterEach( () => {
		jest.useRealTimers();
	} );

	it.each( [ '2026-12-31T12:00:00Z', '2026-12-15T12:00:00Z' ] )( 'parses a date in a shorter month when today is %s', ( today ) => {
		jest.useFakeTimers( 'modern' ).setSystemTime( new Date( today ) );
		expect( AFCH.parseForTimestamp( 'Comment. 10:05, 5 February 2026 (UTC)', true ) ).toBe( 20260205100500 );
		expect( AFCH.parseForTimestamp( '10:05, 5 February 2026 (UTC)' ).toISOString() ).toBe( '2026-02-05T10:05:00.000Z' );
	} );
} );
