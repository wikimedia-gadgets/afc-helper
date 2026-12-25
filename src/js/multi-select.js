// <nowiki>
/**
 * Use a Codex lookup for editing and keep the select for AFCH's form handlers.
 *
 * @param {jQuery} $select
 * @param {Object} config
 * @param {string} config.label
 * @param {string} config.placeholder
 * @param {boolean} [config.sort] Sort ungrouped options by display name
 * @param {boolean} [config.manual] Offer to add unlisted WikiProject templates
 * @param {Function} [config.suggest] Fetch category suggestions for a prefix
 * @param {string[]} [config.frequent] Reason codes to show at the top
 * @param {number} [config.limit] Maximum number of selections
 * @param {string} [config.noResults]
 */
AFCH.setupMultiSelect = function ( $select, config ) {
	const select = $select[ 0 ];
	if ( !select ) {
		return;
	}

	mw.loader.using( [ 'vue', '@wikimedia/codex' ] ).done( ( require ) => {
		if ( !select.isConnected ) {
			return;
		}
		const { createMwApp, ref, shallowRef, computed } = require( 'vue' );
		const { CdxMultiselectLookup } = require( '@wikimedia/codex' );
		const id = select.id + '-search';
		const $host = $( '<div>' ).addClass( 'afch-multiselect' ).insertAfter( $select );
		const toItem = ( option ) => ( { value: option.value, label: option.text } );
		const compare = new Intl.Collator( undefined, { sensitivity: 'base' } ).compare;
		const chips = ref( [] );
		const selected = ref( [] );
		const items = shallowRef( [] );
		const error = ref( '' );
		const batchSize = 50;
		const visible = ref( batchSize );
		let revision = 0;

		function sync( event, fromLookup ) {
			if ( !fromLookup ) {
				selected.value = $select.val();
				chips.value = Array.from( select.selectedOptions, toItem );
			}
		}

		function update( values ) {
			// Only add dynamic suggestions to the form when they're selected.
			if ( config.suggest || config.manual ) {
				const options = Array.from( select.options );
				const existing = new Set( options.map( ( option ) => option.value ) );
				const added = values.find( ( value ) => !existing.has( value ) );
				if ( added ) {
					const next = options.find( ( option ) => compare( option.text, added ) > 0 );
					select.add( new Option( added, added ), next || null );
				}
			}
			$select.val( values ).trigger( 'change', [ true ] );
		}

		function filter( query ) {
			const term = query.toLowerCase();
			const matches = ( label ) => label.toLowerCase().includes( term );
			const options = Array.from( select.options ).filter( ( option ) => option.value && !option.disabled );
			const results = [];
			const frequent = 'Frequently used';
			const promoted = config.frequent && matches( frequent ) ?
				config.frequent.map( ( value ) => options.find( ( option ) => option.value === value ) ).filter( Boolean ) : [];
			if ( promoted.length ) {
				results.push( { label: frequent, items: promoted.map( toItem ) } );
			}
			let group;
			for ( const option of options ) {
				const heading = option.parentNode.label;
				const match = matches( option.text ) || ( heading && matches( heading ) );
				if ( !match || promoted.includes( option ) ) {
					continue;
				}
				if ( heading && ( !group || group.label !== heading ) ) {
					group = { label: heading, items: [] };
					results.push( group );
				}
				( heading ? group.items : results ).push( toItem( option ) );
			}
			if ( config.manual && query && !results.length ) {
				const existing = options.find( ( option ) => option.value.toLowerCase() === term );
				results.push( existing ? toItem( existing ) : { value: query, description: 'Add unlisted WikiProject manually' } );
			}
			return results;
		}

		const suggest = mw.util.debounce( 500, ( query, request ) => {
			if ( request !== revision ) {
				return;
			}
			config.suggest( query ).done( ( values ) => {
				if ( request === revision ) {
					items.value = Array.from( new Set( values ) ).sort( compare ).map( ( value ) => ( { value } ) );
				}
			} ).fail( () => {
				if ( request === revision ) {
					error.value = 'Could not load suggestions. Try again.';
					items.value = [];
				}
			} );
		} );

		function search( value ) {
			const query = value.trim();
			revision++;
			error.value = '';
			visible.value = batchSize;
			if ( config.suggest && query ) {
				suggest( query, revision );
			} else {
				items.value = config.suggest ? [] : filter( query );
			}
		}

		const full = computed( () => selected.value.length >= ( config.limit || Infinity ) );
		const menuItems = computed( () => full.value ? [] : items.value.slice( 0, visible.value ) );
		if ( config.sort ) {
			$select.append( Array.from( select.options ).sort( ( a, b ) => compare( a.text, b.text ) ) );
		}
		sync();
		search( '' );
		const app = createMwApp( {
			components: { CdxMultiselectLookup },
			setup: () => ( { chips, selected, menuItems, config, full, error, visible, batchSize, update, search } ),
			template: `
				<cdx-multiselect-lookup
					v-model:input-chips="chips"
					v-model:selected="selected"
					:menu-items="menuItems"
					:menu-config="{ visibleItemLimit: 8 }"
					:aria-label="config.label"
					:placeholder="full ? 'Two reasons selected' : config.placeholder"
					:maxlength="full ? 0 : null"
					highlight-query
					@input="search"
					@update:selected="update"
					@load-more="visible += batchSize"
				>
					<template #no-results>{{ error || config.noResults || 'No matches' }}</template>
				</cdx-multiselect-lookup>`
		} );
		app.config.idPrefix = select.id;
		app.mount( $host[ 0 ] );
		// An id prop would put the same ID on both the wrapper and the input.
		$host.find( 'input' ).attr( 'id', id );
		$select.prev( 'label' ).attr( 'for', id );
		$select.hide().on( 'change', sync );
		$host.one( 'afch-unmount', () => {
			revision++;
			$select.off( 'change', sync );
			app.unmount();
		} );
	} );
};
// </nowiki>
