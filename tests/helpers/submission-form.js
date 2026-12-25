/* eslint-env jest, node */

const fs = require( 'fs' );
const path = require( 'path' );

/**
 * Renders a review form from the real template, with the API, Chosen and debouncing mocked.
 *
 * @param {Object} [options]
 * @param {Object} [options.page] overrides for the submission page
 * @param {Object} [options.submission] overrides for the submission
 * @param {Object} [options.dependencies] overrides for the AFCH.SubmissionForms dependencies
 * @param {Function} [options.apiGet] replacement for AFCH.api.get
 * @param {string} [options.talkText] wikitext of every page created with AFCH.Page
 * @return {Object} $panel, forms, and a restore function to call after the test
 */
module.exports = function createSubmissionForm( options = {} ) {
	const original = { api: AFCH.api, Page: AFCH.Page, consts: AFCH.consts, chosen: $.fn.chosen, debounce: mw.util.debounce };
	const template = fs.readFileSync( path.join( __dirname, '../../src/templates/tpl-submissions.html' ), 'utf8' );
	const views = new AFCH.Views( template );
	// Forms look up some elements by ID in the whole document, so remove anything left over from other tests
	const $panel = $( '<div>' ).appendTo( $( document.body ).empty() );

	$.fn.chosen = function () {
		return this;
	};
	mw.util.debounce = ( delay, callback ) => callback;
	AFCH.consts = $.extend( {}, original.consts, { user: 'Reviewer', pagename: 'Draft:Example' } );
	AFCH.api = {
		get: options.apiGet || ( () => $.Deferred() ),
		parse: () => $.Deferred()
	};
	AFCH.Page = function ( title ) {
		original.Page.call( this, title );
		this.getText = () => $.Deferred().resolve( options.talkText || '' );
		this.getTemplates = () => $.Deferred().resolve( [] );
	};
	jest.spyOn( AFCH.userData, 'get' ).mockReturnValue( false );
	jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( [ { displayName: 'Example', templateName: 'WikiProject Example' } ] );

	const forms = new AFCH.SubmissionForms( $.extend( {
		$afch: $panel,
		page: $.extend( {
			getText: () => $.Deferred().resolve( 'Lead.' ),
			getCategories: () => $.Deferred().resolve( [] ),
			getShortDescription: () => $.Deferred().resolve( '' ),
			getTalkPage: () => new AFCH.Page( 'Draft talk:Example' )
		}, options.page ),
		submission: $.extend( { shortTitle: 'Example', submitters: [] }, options.submission ),
		loadView: ( name, data, callback ) => {
			$panel.empty().append( views.renderView( name, data ) );
			if ( callback ) {
				callback();
			}
		},
		prepareForProcessing: jest.fn(),
		checkForEditConflict: () => $.Deferred().resolve( false ),
		showEditConflictMessage: jest.fn()
	}, options.dependencies ) );

	return {
		$panel: $panel,
		forms: forms,
		restore: () => {
			$panel.remove();
			jest.restoreAllMocks();
			AFCH.api = original.api;
			AFCH.Page = original.Page;
			AFCH.consts = original.consts;
			$.fn.chosen = original.chosen;
			mw.util.debounce = original.debounce;
		}
	};
};
