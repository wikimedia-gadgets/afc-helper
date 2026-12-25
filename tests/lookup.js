/* eslint-env node */

const { nextTick } = require( 'vue' );

// Codex emits input on the next tick and Vue then renders the new menu.
async function flushLookup() {
	await nextTick();
	await nextTick();
}

async function search( $input, query ) {
	$input[ 0 ].focus();
	$input.val( query )[ 0 ].dispatchEvent( new Event( 'input', { bubbles: true } ) );
	await flushLookup();
}

async function press( $input, key ) {
	$input[ 0 ].dispatchEvent( new KeyboardEvent( 'keydown', { key: key, bubbles: true, cancelable: true } ) );
	await flushLookup();
}

module.exports = { flushLookup, search, press };
