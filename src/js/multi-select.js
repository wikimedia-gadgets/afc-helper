// <nowiki>
/**
 * Keep the select as the source of form values and change events. The search
 * field lists available options and each selection gets a remove button.
 *
 * @param {jQuery} $select
 * @param {Object} config
 * @param {string} config.label
 * @param {string} config.placeholder
 * @param {boolean} [config.sort] Sort ungrouped options by display name
 * @param {boolean} [config.manual] Offer to add unlisted WikiProject templates
 * @param {Function} [config.suggest] Fetch category suggestions for a prefix
 * @param {string[]} [config.frequent] Reason codes to also show at the top
 * @param {number} [config.limit] Maximum number of selections
 * @param {string} [config.noResults]
 */
AFCH.setupMultiSelect = function ( $select, config ) {
	const select = $select[ 0 ];
	if ( !select ) {
		return;
	}

	const id = select.id + '-search';
	const $box = $( '<div>' ).addClass( 'afch-multiselect' ).insertAfter( $select );
	const $tags = $( '<span>' ).appendTo( $box );
	const $input = $( '<input>' ).attr( {
		id: id,
		role: 'combobox',
		autocomplete: 'off',
		'aria-label': config.label,
		'aria-autocomplete': 'list',
		'aria-controls': id + '-list',
		'aria-expanded': 'false'
	} ).appendTo( $box );
	const $list = $( '<div>' ).attr( {
		id: id + '-list', role: 'listbox', 'aria-label': config.label
	} ).addClass( 'afch-results' ).hide().appendTo( $box );
	let active = null, results = [], revision = 0;
	let navigated = false;

	$select.prev( 'label' ).attr( 'for', id );
	$select.hide();

	function sortOptions() {
		const compare = new Intl.Collator( undefined, { sensitivity: 'base' } ).compare;
		const options = Array.from( select.options );
		options.sort( ( a, b ) => compare( a.text, b.text ) );
		$select.append( options );
	}

	function close() {
		// Ignore pending suggestions after Escape, blur or a change of query.
		revision++;
		results = [];
		active = null;
		$input.attr( 'aria-expanded', 'false' ).removeAttr( 'aria-activedescendant' );
		$list.hide().empty();
	}

	function renderSelections() {
		close();
		$tags.empty();
		const full = select.selectedOptions.length >= ( config.limit || Infinity );
		$input.val( '' ).prop( 'readOnly', full ).attr( 'placeholder', full ? 'Two reasons selected' : config.placeholder );
		for ( const option of select.selectedOptions ) {
			$( '<button>' ).attr( { type: 'button', 'aria-label': 'Remove ' + option.text } )
				.text( option.text ).appendTo( $tags ).on( 'click', () => {
					option.selected = false;
					$select.trigger( 'change' );
					$input.trigger( 'focus' );
				} );
		}
	}

	function choose( option ) {
		if ( option.selected || $input.prop( 'readOnly' ) ) {
			return;
		}
		if ( !option.parentNode ) {
			// A manually entered WikiProject.
			select.add( option );
			sortOptions();
		}
		option.selected = true;
		$select.trigger( 'change' );
	}

	function highlight( item, source ) {
		navigated = !!source;
		if ( active !== item ) {
			if ( active ) {
				active.removeAttribute( 'aria-selected' );
			}
			active = item;
			item.setAttribute( 'aria-selected', 'true' );
			$input.attr( 'aria-activedescendant', item.id );
		}
		if ( source === 'mouse' || ( !source && item === results[ 0 ] ) ) {
			return;
		}
		if ( item.offsetTop < $list.scrollTop() ) {
			$list.scrollTop( item.offsetTop );
		} else if ( item.offsetTop + item.offsetHeight > $list.scrollTop() + $list.height() ) {
			$list.scrollTop( item.offsetTop + item.offsetHeight - $list.height() );
		}
	}

	function showResults( { pending = false, error, preferred } = {} ) {
		close();
		if ( $input.prop( 'readOnly' ) || document.activeElement !== $input[ 0 ] ) {
			return;
		}

		const query = $input.val().trim();
		const pattern = query && new RegExp( mw.util.escapeRegExp( query ), 'i' );
		let group, $section = $list;

		function setLabel( element, text ) {
			const match = pattern && pattern.exec( text );
			if ( !match ) {
				element.textContent = text;
				return;
			}
			const mark = document.createElement( 'mark' );
			mark.textContent = match[ 0 ];
			element.append( text.slice( 0, match.index ), mark, text.slice( match.index + match[ 0 ].length ) );
		}

		function addResult( option, heading, text ) {
			if ( heading && heading !== group ) {
				$section = $( '<div>' ).attr( { role: 'group', 'aria-label': heading } ).appendTo( $list );
				const $heading = $( '<strong>' ).attr( 'aria-hidden', 'true' ).appendTo( $section );
				setLabel( $heading[ 0 ], heading );
			}
			group = heading;
			const item = document.createElement( 'div' );
			item.setAttribute( 'role', 'option' );
			item.id = id + '-' + results.length;
			setLabel( item, text || option.text );
			item.addEventListener( 'click', () => choose( option ) );
			$section[ 0 ].appendChild( item );
			results.push( item );
		}

		if ( !error ) {
			const available = Array.from( select.options ).filter( ( option ) => option.value && !option.selected && !option.disabled );
			const frequentHeading = 'Frequently used';
			if ( config.frequent && ( !pattern || pattern.test( frequentHeading ) ) ) {
				for ( const value of config.frequent ) {
					const option = available.find( ( entry ) => entry.value === value );
					if ( option ) {
						addResult( option, frequentHeading );
					}
				}
			}
			for ( const option of available ) {
				const heading = option.parentNode.label;
				if ( !pattern || ( config.suggest && !pending ) || pattern.test( option.text ) || ( heading && pattern.test( heading ) ) ) {
					addResult( option, heading );
				}
			}
			if ( config.manual && query && !results.length ) {
				const term = query.toLowerCase();
				const existing = Array.from( select.options ).find( ( option ) => option.value.toLowerCase() === term || option.text.toLowerCase() === term );
				if ( !existing ) {
					addResult( new Option( query, query ), '', 'Add {{' + query + '}} manually' );
				} else if ( !existing.selected ) {
					addResult( existing );
				}
			}
		}
		if ( !results.length ) {
			if ( pending || ( !query && config.suggest ) ) {
				return;
			}
			$list.text( error || config.noResults || 'No matches' );
		}
		$list.show().scrollTop( 0 );
		$input.attr( 'aria-expanded', 'true' );
		if ( results.length ) {
			const previous = preferred && results.find( ( item ) => item.textContent === preferred );
			highlight( previous || results[ 0 ] );
		}
	}

	const suggest = mw.util.debounce( 500, ( query, request ) => {
		if ( request !== revision || !select.isConnected ) {
			return;
		}
		config.suggest( query ).done( ( values ) => {
			if ( request !== revision ) {
				return;
			}
			$select.children().not( ':selected' ).remove();
			const seen = new Set( $select.val() );
			for ( const value of values ) {
				if ( !seen.has( value ) ) {
					select.add( new Option( value, value ) );
					seen.add( value );
				}
			}
			sortOptions();
			// Keep a result the user navigated to while this request was pending.
			showResults( { preferred: navigated && active && active.textContent } );
		} ).fail( () => {
			if ( request === revision && !results.length ) {
				showResults( { error: 'Could not load suggestions. Try again.' } );
			}
		} );
	} );

	function search() {
		const query = $input.val().trim();
		if ( config.suggest && query ) {
			// Filter the last response while the next prefix lookup is in flight.
			showResults( { pending: true } );
			suggest( query, revision );
		} else {
			showResults();
		}
	}

	// Keep focus on the combobox when clicking a suggestion.
	$list.on( 'mousedown', ( event ) => event.preventDefault() );
	$list.on( 'mousemove', '[role="option"]', function () {
		highlight( this, 'mouse' );
	} );
	$input.on( 'focus input', search ).on( 'blur', close ).on( 'click', () => {
		if ( $input.attr( 'aria-expanded' ) === 'false' ) {
			search();
		}
	} ).on( 'keydown', ( event ) => {
		if ( event.originalEvent && event.originalEvent.isComposing ) {
			return;
		}
		if ( event.key === 'Escape' ) {
			close();
		} else if ( event.key === 'Backspace' && !$input.val() ) {
			event.preventDefault();
			$tags.children().last().trigger( 'click' );
		} else if ( event.key === 'Enter' && $input.attr( 'aria-expanded' ) === 'true' ) {
			event.preventDefault();
			if ( active ) {
				active.click();
			}
		} else if ( event.key === 'ArrowDown' || event.key === 'ArrowUp' ) {
			event.preventDefault();
			if ( $input.attr( 'aria-expanded' ) === 'false' ) {
				search();
				if ( event.key === 'ArrowDown' ) {
					return;
				}
			}
			if ( !results.length ) {
				return;
			}
			const step = event.key === 'ArrowDown' ? 1 : -1;
			const item = results[ ( results.indexOf( active ) + step + results.length ) % results.length ];
			highlight( item, 'keyboard' );
		}
	} );

	if ( config.sort ) {
		sortOptions();
	}
	$select.on( 'change', renderSelections );
	renderSelections();
};
// </nowiki>
