/**
 * Tests for src/js/preferences.js
 */

/* eslint-env jest */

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
} );
