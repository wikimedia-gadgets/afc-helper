// <nowiki>
( function () {
	$.extend( AFCH, {
		/**
		 * AFCH.Preferences is a mechanism for accessing and altering user
		 * preferences in regards to the script.
		 *
		 * Preferences are edited in a native dialog and persisted using AFCH.userData.
		 *
		 * Typical usage:
		 *  AFCH.preferences = new AFCH.Preferences();
		 *  AFCH.preferences.initLink( $( '.put-prefs-link-here' ) );
		 *
		 * @type {Object}
		 */
		Preferences: function () {
			let dialog, content, saveButton, busy = false;

			/**
			 * Default values for user preferences; details for each preference can be
			 * found inline in `templates/tpl-preferences.html`.
			 *
			 * @type {Object}
			 */
			this.prefDefaults = {
				autoOpen: false,
				logCsd: true,
				launchLinkPosition: 'p-cactions',
				logAfc: true,
				noWatch: false,
				autoSubscribe: false
			};

			/**
			 * Current user's preferences
			 *
			 * @type {Object}
			 */
			this.prefStore = $.extend( {}, this.prefDefaults, AFCH.userData.get( 'preferences', {} ) );

			/**
			 * Create the dialog once. Keep the controls outside the view so the user
			 * can still close it while the preferences template is loading.
			 */
			const createDialog = () => {
				dialog = document.createElement( 'dialog' );
				dialog.className = 'afch-preferences-dialog';
				dialog.setAttribute( 'aria-labelledby', 'afch-preferences-title' );
				dialog.innerHTML = `
					<header>
						<strong id="afch-preferences-title">AFCH Preferences</strong>
						<button type="button" class="afch-close" aria-label="Close">×</button>
					</header>
					<div class="afch-preferences-content"></div>
					<footer>
						<button type="button" class="afch-cancel">Cancel</button>
						<button type="button" class="afch-save" disabled>Save preferences</button>
					</footer>`;

				content = dialog.querySelector( '.afch-preferences-content' );
				saveButton = dialog.querySelector( '.afch-save' );
				dialog.querySelector( '.afch-close' ).addEventListener( 'click', closeDialog );
				dialog.querySelector( '.afch-cancel' ).addEventListener( 'click', closeDialog );
				saveButton.addEventListener( 'click', () => this.save() );

				document.body.appendChild( dialog );
				AFCH.addDestroyFunction( () => dialog.remove() );
			};

			function closeDialog() {
				if ( dialog.close ) {
					dialog.close();
				} else {
					dialog.removeAttribute( 'open' );
				}
			}

			function showSpinner() {
				busy = true;
				saveButton.disabled = true;
				content.textContent = '';
				content.appendChild( $.createSpinner( { size: 'large', type: 'block' } )[ 0 ] );
			}

			/**
			 * Open the dialog and load the preferences template on first use.
			 */
			this.initDialog = function () {
				if ( !dialog ) {
					createDialog();
				}
				if ( dialog.hasAttribute( 'open' ) ) {
					return;
				}

				if ( dialog.showModal ) {
					dialog.showModal();
				} else {
					// Older browsers can still display a non-modal preferences panel.
					dialog.setAttribute( 'open', '' );
					dialog.querySelector( '.afch-close' ).focus();
				}

				if ( busy ) {
					return;
				}
				if ( this.views ) {
					this.renderMain();
					return;
				}

				showSpinner();
				$.ajax( {
					type: 'GET',
					url: AFCH.consts.baseurl + '-tpl-preferences.js',
					dataType: 'text'
				} ).done( ( data ) => {
					this.views = new AFCH.Views( data );
					this.renderMain();
				} ).fail( () => {
					content.textContent = 'Could not load preferences. Close and reopen to try again.';
				} ).always( () => {
					busy = false;
				} );
			};

			/**
			 * Re-render on each open so Cancel and Escape discard unsaved changes.
			 *
			 * @param {Object} [values] Keep the user's edits when a save fails.
			 */
			this.renderMain = function ( values = this.prefStore ) {
				const $view = this.views.renderView( 'preferences', Object.assign( {}, values, {
					userAgent: window.navigator.userAgent
				} ) );
				content.textContent = '';
				content.append( ...$view );
				for ( const select of content.querySelectorAll( 'select' ) ) {
					select.value = values[ select.id ];
				}
				saveButton.disabled = false;
			};

			this.save = function () {
				const values = Object.assign( {}, this.prefStore, AFCH.getFormValues( $( content ).find( '.afch-input' ) ) );
				showSpinner();
				AFCH.userData.set( 'preferences', values ).done( () => {
					Object.assign( this.prefStore, values );
					closeDialog();
					mw.notify( 'AFCH: Preferences saved successfully! They will take effect when the current page is ' +
						'reloaded or when you browse to another page.' );
				} ).fail( () => {
					this.renderMain( values );
					content.prepend( 'Could not save preferences. Please try again.' );
				} ).always( () => {
					busy = false;
				} );
			};

			/**
			 * @param {jQuery} $element Container for the preferences button
			 * @param {string} [linkText] Text to display on the button
			 */
			this.initLink = function ( $element, linkText ) {
				const button = document.createElement( 'button' );
				button.type = 'button';
				button.textContent = linkText || 'Update preferences';
				button.className = 'preferences-link link';
				button.setAttribute( 'aria-haspopup', 'dialog' );
				button.addEventListener( 'click', () => this.initDialog() );
				$element.append( button );
			};
		}
	} );

}() );
// </nowiki>
