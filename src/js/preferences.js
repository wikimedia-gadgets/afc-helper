// <nowiki>
( function () {
	$.extend( AFCH, {
		/**
		 * Manages the current user's preferences in the review panel.
		 *
		 * @constructor
		 */
		Preferences: function () {
			let saving = false;

			this.prefDefaults = {
				autoOpen: false,
				logCsd: true,
				launchLinkPosition: 'p-cactions',
				logAfc: true,
				noWatch: false,
				autoSubscribe: false
			};

			this.prefStore = $.extend( {}, this.prefDefaults, AFCH.userData.get( 'preferences', {} ) );

			/**
			 * @param {jQuery} $afch Review panel
			 * @param {Function} loadView
			 * @param {Function} returnToMain
			 */
			this.show = function ( $afch, loadView, returnToMain ) {
				if ( saving ) {
					mw.notify( 'Preferences are still being saved.' );
					return;
				}

				loadView( 'preferences', Object.assign( {}, this.prefStore, {
					userAgent: window.navigator.userAgent
				} ) );

				const $form = $afch.find( '.afch-preferences' );
				const $controls = $form.find( 'input, select, button' );
				const $save = $form.find( '.afch-save' );
				const $error = $form.find( '.afch-preferences-error' );

				$form.find( '#launchLinkPosition' ).val( this.prefStore.launchLinkPosition );
				$form.find( '#autoOpen' ).trigger( 'focus' );
				$form.find( '.afch-cancel' ).on( 'click', returnToMain );
				$form.on( 'submit', ( event ) => {
					event.preventDefault();
					if ( saving ) {
						return;
					}

					const values = Object.assign( {}, this.prefStore, AFCH.getFormValues( $form.find( '.afch-input' ) ) );
					saving = true;
					$error.empty();
					$controls.prop( 'disabled', true );
					$save.text( 'Saving...' );

					AFCH.userData.set( 'preferences', values ).done( () => {
						Object.assign( this.prefStore, values );
						// The reviewer may have left the view while the request was pending.
						if ( $form[ 0 ].isConnected ) {
							returnToMain();
						}
						mw.notify( 'AFCH: Preferences saved successfully! They will take effect when the current page is ' +
							'reloaded or when you browse to another page.' );
					} ).fail( () => {
						if ( !$form[ 0 ].isConnected ) {
							mw.notify( 'AFCH: Could not save preferences.', { type: 'error' } );
							return;
						}
						$controls.prop( 'disabled', false );
						$save.text( 'Save preferences' ).trigger( 'focus' );
						$error.text( 'Could not save preferences. Please try again.' );
					} ).always( () => {
						saving = false;
					} );
				} );
			};
		}
	} );

}() );
// </nowiki>
