/**
 * Tests for src/js/submission-panel.js
 */

/* eslint-env jest, node */

const { search, press, flushLookup } = require( './lookup.js' );
const fs = require( 'fs' );
const path = require( 'path' );

async function waitFor( predicate ) {
	for ( let i = 0; i < 100; i++ ) {
		if ( predicate() ) {
			return;
		}
		await new Promise( ( resolve ) => {
			setTimeout( resolve, 10 );
		} );
	}
	throw new Error( 'Timed out waiting for AFCH' );
}

describe( 'gadget startup', () => {
	let originalFlag, originalAFCH, originalPrefs, config, setup, addLink;

	beforeEach( () => {
		originalFlag = inUnitTestEnvironment;
		originalAFCH = window.AFCH;
		originalPrefs = AFCH.prefs;
		inUnitTestEnvironment = undefined;
		AFCH.prefs = { autoOpen: false, launchLinkPosition: 'p-cactions' };
		config = { wgNamespaceNumber: 118, wgArticleId: 1, wgPageContentModel: 'wikitext' };
		jest.spyOn( mw.config, 'get' ).mockImplementation( ( key ) => config[ key ] );
		setup = jest.spyOn( AFCH, 'setup' ).mockImplementation( () => {} );
		addLink = jest.spyOn( mw.util, 'addPortletLink' ).mockImplementation( () => $( '<a>' )[ 0 ] );
		jest.spyOn( AFCH, 'addDestroyFunction' ).mockImplementation( () => {} );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		window.AFCH = originalAFCH;
		AFCH.prefs = originalPrefs;
		inUnitTestEnvironment = originalFlag;
	} );

	function loadSubmissions() {
		jest.isolateModules( () => {
			require( '../src/js/submission-panel.js' );
		} );
	}

	it( 'sets up before adding the launch link', async () => {
		addLink.mockImplementation( () => {
			expect( setup ).toHaveBeenCalledTimes( 1 );
			return $( '<a>' )[ 0 ];
		} );
		loadSubmissions();
		await waitFor( () => addLink.mock.calls.length );
	} );

	it.each( [
		[ 'nonexistent page', 'wgArticleId', 0 ],
		[ 'non-wikitext page', 'wgPageContentModel', 'javascript' ]
	] )( 'does not add the launch link on a %s', async ( description, key, value ) => {
		config[ key ] = value;
		loadSubmissions();
		await waitFor( () => setup.mock.calls.length );
		expect( addLink ).not.toHaveBeenCalled();
	} );

	it( 'does not initialize outside the allowed namespaces', () => {
		config.wgNamespaceNumber = 0;
		loadSubmissions();
		expect( setup ).not.toHaveBeenCalled();
		expect( addLink ).not.toHaveBeenCalled();
	} );

	it( 'does not add a link if setup synchronously destroys AFCH', async () => {
		setup.mockImplementation( () => {
			window.AFCH = false;
		} );
		loadSubmissions();
		await waitFor( () => setup.mock.calls.length );
		expect( addLink ).not.toHaveBeenCalled();
	} );
} );

describe( 'submission actions', () => {
	let originalSubmission, OriginalPage, originalFlag,
		originalConsts, originalPrefs, originalPreferences, originalApi, editPage, getCategories;

	beforeEach( () => {
		originalSubmission = AFCH.Submission;
		OriginalPage = AFCH.Page;
		originalFlag = inUnitTestEnvironment;
		originalConsts = AFCH.consts;
		originalPrefs = AFCH.prefs;
		originalPreferences = AFCH.preferences;
		originalApi = AFCH.api;
		inUnitTestEnvironment = undefined;

		document.body.innerHTML = '<div id="mw-content-text"></div>';
		AFCH.consts = {
			pagename: 'Draft:Example',
			user: 'Reviewer',
			baseurl: originalConsts.baseurl,
			actionTags: { accept: 'AFCH-accept', decline: 'AFCH-decline', comment: 'AFCH-comment' }
		};
		AFCH.prefs = { autoOpen: false };
		AFCH.api = { get: jest.fn() };
		editPage = jest.fn();
		getCategories = jest.fn( () => $.Deferred().resolve( [] ) );
		AFCH.Page = function ( title ) {
			const page = new OriginalPage( title );
			page.getText = () => $.Deferred().resolve( '{{AfC submission||u=Author}}' );
			page.getCategories = getCategories;
			page.exists = () => $.Deferred().resolve( true );
			page.edit = ( options ) => {
				editPage( page.rawTitle, options );
				return $.Deferred().resolve();
			};
			return page;
		};
		jest.spyOn( mw.util, 'addPortletLink' ).mockImplementation( () => $( '<a>' ).attr( 'id', 'afch-launch' ).appendTo( document.body )[ 0 ] );
		jest.spyOn( AFCH, 'setup' ).mockImplementation( () => {} );
		const getConfig = mw.config.get.bind( mw.config );
		jest.spyOn( mw.config, 'get' ).mockImplementation( ( key ) => {
			const values = {
				wgArticleId: 1,
				wgPageContentModel: 'wikitext',
				wgNamespaceNumber: 118,
				wgCurRevisionId: 1,
				wgPageName: 'Draft:Example',
				wgUserName: 'Reviewer'
			};
			return Object.prototype.hasOwnProperty.call( values, key ) ? values[ key ] : getConfig( key );
		} );

		jest.isolateModules( () => {
			require( '../src/js/submission-panel.js' );
		} );

		jest.spyOn( AFCH.Submission.prototype, 'parse' ).mockImplementation( function () {
			this.templates = [ { status: '', timestamp: '20240101000000', params: { u: 'Author' } } ];
			this.sortAndParseInternalData();
			return $.Deferred().resolve( this );
		} );
		jest.spyOn( AFCH.Submission.prototype, 'getSubmitter' ).mockImplementation( () => $.Deferred().resolve( 'Author' ) );
		jest.spyOn( AFCH.userData, 'get' ).mockImplementation( ( key, fallback ) => fallback );
		jest.spyOn( AFCH.userData, 'set' ).mockImplementation( () => $.Deferred().resolve() );
		jest.spyOn( AFCH.actions, 'logAfc' ).mockImplementation( () => {} );
		jest.spyOn( AFCH.actions, 'logCSD' ).mockImplementation( () => {} );
		jest.spyOn( AFCH.status, 'init' ).mockImplementation( () => {} );
		AFCH.api.get.mockImplementation( ( params ) => {
			if ( params.list === 'backlinks' ) {
				return $.Deferred().resolve( { query: { backlinks: [ { title: 'Linked article' } ] } } );
			}
			if ( params.revids ) {
				return $.Deferred().resolve( { query: { pages: [ { revisions: [ { timestamp: '2024-01-01T00:00:00Z' } ] } ] } } );
			}
			if ( params.rvstart ) {
				return $.Deferred().resolve( { query: { pages: [ {} ] } } );
			}
			return $.Deferred();
		} );
		jest.spyOn( $, 'ajax' ).mockImplementation( () => $.Deferred().resolve(
			fs.readFileSync( path.join( __dirname, '..', 'src', 'templates', 'tpl-submissions.html' ), 'utf8' )
		) );
	} );

	afterEach( () => {
		$( '.afch-multiselect' ).trigger( 'afch-unmount' );
		$( document ).off( 'ajaxStop' );
		jest.restoreAllMocks();
		AFCH.Submission = originalSubmission;
		AFCH.Page = OriginalPage;
		AFCH.consts = originalConsts;
		AFCH.prefs = originalPrefs;
		AFCH.preferences = originalPreferences;
		AFCH.api = originalApi;
		inUnitTestEnvironment = originalFlag;
	} );

	it( 'requests the submissions template at its deployed page name', async () => {
		await waitFor( () => $( '#afch-launch' ).length );
		$( '#afch-launch' ).trigger( 'click' );
		await waitFor( () => $( '#afchDecline' ).length );
		expect( $.ajax ).toHaveBeenCalledWith( expect.objectContaining( {
			url: expect.stringContaining( 'title=MediaWiki:Gadget-afchelper-tpl-submissions.js' ),
			dataType: 'text'
		} ) );
	} );

	describe( 'preferences view', () => {
		beforeEach( async () => {
			AFCH.userData.get.mockReturnValueOnce( { launchLinkPosition: 'p-tb' } );
			AFCH.preferences = new AFCH.Preferences();
			AFCH.prefs = AFCH.preferences.prefStore;
			jest.spyOn( mw, 'notify' ).mockImplementation( () => {} );
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '.preferences-link' ).length );
			$( '.preferences-link' ).trigger( 'click' );
		} );

		it( 'uses the loaded panel template and shows saved preferences', () => {
			expect( $.ajax ).toHaveBeenCalledTimes( 1 );
			expect( $( '.panel-wrapper .afch-preferences' ) ).toHaveLength( 1 );
			expect( $( '#afchDecline' ) ).toHaveLength( 0 );
			expect( $( '.back-link' ).hasClass( 'hidden' ) ).toBe( false );
			expect( $( '#launchLinkPosition' ).val() ).toBe( 'p-tb' );
			expect( $( '#logAfc' ).prop( 'checked' ) ).toBe( true );
		} );

		it.each( [ '.back-link', '.afch-cancel' ] )( 'discards edits via %s', async ( selector ) => {
			$( '#logAfc' ).trigger( 'click' );
			$( selector ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			expect( AFCH.userData.set ).not.toHaveBeenCalled();
			expect( document.activeElement ).toBe( $( '.preferences-link' )[ 0 ] );
			$( '.preferences-link' ).trigger( 'click' );
			expect( $( '#logAfc' ).prop( 'checked' ) ).toBe( true );
		} );

		it( 'saves once and returns to the main view with updated preferences', async () => {
			const save = $.Deferred();
			AFCH.userData.set.mockReturnValue( save );
			$( '#logAfc' ).trigger( 'click' );
			$( '#launchLinkPosition' ).val( 'p-cactions' );
			$( '.afch-save' ).trigger( 'click' );
			expect( $( '.afch-save' ).prop( 'disabled' ) ).toBe( true );
			$( '.afch-preferences' ).trigger( 'submit' );
			expect( AFCH.userData.set ).toHaveBeenCalledTimes( 1 );
			expect( AFCH.userData.set ).toHaveBeenCalledWith( 'preferences', expect.objectContaining( {
				logAfc: false, launchLinkPosition: 'p-cactions'
			} ) );
			expect( AFCH.prefs.logAfc ).toBe( true );
			save.resolve();
			await waitFor( () => $( '#afchDecline' ).length );
			expect( mw.notify ).toHaveBeenCalledTimes( 1 );
			$( '.preferences-link' ).trigger( 'click' );
			expect( $( '#logAfc' ).prop( 'checked' ) ).toBe( false );
			expect( $( '#launchLinkPosition' ).val() ).toBe( 'p-cactions' );
		} );

		it( 'keeps edits for retry after a failed save', async () => {
			AFCH.userData.set.mockReturnValueOnce( $.Deferred().reject() );
			$( '#autoOpen' ).trigger( 'click' );
			$( '.afch-save' ).trigger( 'click' );
			expect( AFCH.prefs.autoOpen ).toBe( false );
			expect( $( '.afch-preferences-error' ).text() ).toContain( 'Could not save' );
			expect( $( '#autoOpen' ).prop( 'checked' ) ).toBe( true );
			expect( $( '.afch-save' ).prop( 'disabled' ) ).toBe( false );
			$( '.afch-save' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			expect( AFCH.prefs.autoOpen ).toBe( true );
		} );

		it( 'does not interrupt a different view when a pending save completes', async () => {
			const save = $.Deferred();
			AFCH.userData.set.mockReturnValue( save );
			$( '.afch-save' ).trigger( 'click' );
			$( '.back-link' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineReason' ).length );
			save.resolve();
			expect( $( '#declineReason' ) ).toHaveLength( 1 );
		} );
	} );

	it( 'preserves the panel height while returning to the main view', async () => {
		await waitFor( () => $( '#afch-launch' ).length );
		$( '#afch-launch' ).trigger( 'click' );
		await waitFor( () => $( '#afchDecline' ).length );
		$( '#afchDecline' ).trigger( 'click' );
		await waitFor( () => $( '#afchContent' ).length );

		const $content = $( '#afchContent' ).height( 240 );
		$( '.back-link' ).trigger( 'click' );
		expect( $content.children( '.afch-spinner' ).height() ).toBe( 240 );
		await waitFor( () => $( '#afchDecline' ).length );
		expect( $( '.afch-spinner' ) ).toHaveLength( 0 );
	} );

	describe( 'accept workflow', () => {
		it.each( [
			{
				description: 'disabled and wrapped categories',
				draftCategories: '{{Draft categories|[[Category:1900 births|Example]]\n[[Category:Living people]]}}\n[[:Category:Writers]]',
				selectedCategories: [ '1900 births|Example', 'Living people', 'Writers' ],
				lifeStatus: 'living',
				birthYear: '1900',
				deathYear: '',
				subjectName: 'Example, Person',
				expectedCategories: [ '[[Category:1900 births|Example]]', '[[Category:Living people]]', '[[Category:Writers]]' ],
				finalSelection: null
			},
			{
				description: 'normalized and newly generated categories',
				draftCategories: '[[Category:1900_births]]',
				selectedCategories: [ '1900_births' ],
				lifeStatus: 'dead',
				birthYear: '1900',
				deathYear: '1980',
				subjectName: 'Example, Person',
				expectedCategories: [ '[[Category:1900_births]]', '[[Category:1980 deaths]]' ],
				finalSelection: null
			},
			{
				description: 'missing year categories',
				draftCategories: '[[Category:Year of birth missing (living people)]]\n[[:Category:Living people]]',
				selectedCategories: [ 'Living people', 'Year of birth missing (living people)' ],
				lifeStatus: 'living',
				birthYear: '',
				deathYear: '',
				subjectName: 'Example, Person',
				expectedCategories: [ '[[Category:Living people]]', '[[Category:Year of birth missing (living people)]]' ],
				finalSelection: null
			},
			{
				description: 'a deselected wrapped category',
				draftCategories: '{{Draftcat|[[Category:Writers]] [[Category:1900 births]]}}',
				selectedCategories: [ '1900 births', 'Writers' ],
				lifeStatus: 'unknown',
				birthYear: '1900',
				deathYear: '',
				subjectName: 'Example, Person',
				expectedCategories: [ '[[Category:1900 births]]' ],
				finalSelection: [ '1900 births' ]
			},
			{
				description: 'unknown birth and life status without a sort key',
				draftCategories: '',
				selectedCategories: [],
				lifeStatus: 'unknown',
				birthYear: ' unknown ',
				deathYear: '',
				subjectName: ' ',
				expectedCategories: [ '[[Category:Year of birth missing]]' ],
				finalSelection: null
			},
			{
				description: 'missing birth and death years',
				draftCategories: '',
				selectedCategories: [],
				lifeStatus: 'dead',
				birthYear: ' mIssIng ',
				deathYear: '',
				subjectName: ' Person, Example ',
				expectedCategories: [ '[[Category:Year of birth missing]]', '[[Category:Year of death missing]]' ],
				finalSelection: null
			},
			{
				description: 'a whitespace-only death year',
				draftCategories: '',
				selectedCategories: [],
				lifeStatus: 'dead',
				birthYear: '',
				deathYear: '  ',
				subjectName: 'Example, Person',
				expectedCategories: [ '[[Category:Year of birth missing (living people)]]', '[[Category:Living people]]' ],
				finalSelection: null
			},
			{
				description: 'a case-insensitive death status',
				draftCategories: '',
				selectedCategories: [],
				lifeStatus: 'dead',
				birthYear: '1900',
				deathYear: 'unknown',
				subjectName: 'Example, Person',
				expectedCategories: [ '[[Category:1900 births]]' ],
				finalSelection: null
			}
		] )( 'merges biography categories with $description', async ( {
			draftCategories, selectedCategories, lifeStatus, birthYear, deathYear, subjectName, expectedCategories, finalSelection
		} ) => {
			const Page = AFCH.Page;
			AFCH.Page = function ( title ) {
				const page = new Page( title );
				page.getShortDescription = () => $.Deferred().resolve( '' );
				if ( title === 'Draft:Example' ) {
					const categoryPage = new OriginalPage( title );
					categoryPage.pageText = draftCategories;
					categoryPage.hasAdditionalData = true;
					page.getText = () => $.Deferred().resolve( '{{AfC submission||u=Author}}\n' + draftCategories );
					page.getCategories = categoryPage.getCategories.bind( categoryPage );
				} else if ( title === 'Draft talk:Example' ) {
					page.getTemplates = () => $.Deferred().resolve( [] );
				} else if ( title === 'Example' ) {
					page.getTalkPage = () => new AFCH.Page( 'Talk:Example' );
				} else if ( title === 'Wikipedia:Articles for creation/recent' ) {
					page.getText = () => $.Deferred().resolve( '{{afc contrib|existing}}' );
				}
				return page;
			};
			jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( [] );
			jest.spyOn( AFCH.actions, 'movePage' ).mockReturnValue( $.Deferred().resolve( { to: 'Example' } ) );
			AFCH.api.post = jest.fn();

			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchAccept' ).length );
			$( '#afchAccept' ).trigger( 'click' );
			await waitFor( () => $( '#newCategories' ).length );
			expect( $( '#newCategories' ).val() ).toEqual( selectedCategories );
			if ( finalSelection ) {
				$( '#newCategories' ).val( finalSelection ).trigger( 'change' );
			}
			$( '#isBiography' ).prop( 'checked', true ).trigger( 'change' );
			$( '#lifeStatus' ).val( lifeStatus ).trigger( 'change' );
			$( '#birthYear' ).val( birthYear );
			$( '#deathYear' ).val( deathYear );
			$( '#subjectName' ).val( subjectName );
			$( '#notifyUser' ).prop( 'checked', false );
			$( '#afchSubmitForm' ).trigger( 'click' );

			await waitFor( () => editPage.mock.calls.some( ( call ) => call[ 0 ] === 'Example' ) );
			const articleText = editPage.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( articleText.match( /\[\[Category:[^\]]+\]\]/g ) ).toEqual( expectedCategories );
			if ( subjectName.trim() ) {
				expect( articleText ).toContain( '{{DEFAULTSORT:' + subjectName.trim() + '}}' );
			} else {
				expect( articleText ).not.toContain( '{{DEFAULTSORT:' );
			}
			expect( articleText ).not.toMatch( /\{\{Draft categories|\[\[:Category:/i );
			expect( AFCH.api.post ).not.toHaveBeenCalled();
			await waitFor( () => editPage.mock.calls.some( ( call ) => call[ 0 ] === 'Wikipedia:Articles for creation/recent' ) );
		} );

		it( 'preselects WikiProjects inside and outside a banner shell', async () => {
			const Page = AFCH.Page;
			AFCH.Page = function ( title ) {
				const page = new Page( title );
				page.getShortDescription = () => $.Deferred().resolve( '' );
				if ( title === 'Draft talk:Example' ) {
					page.hasAdditionalData = true;
					page.additionalData.rawTemplateModel = `<root>
<template><title>WikiProject banner shell</title><part><name index="1"/><value>
<template><title>WikiProject Chemicals </title><part><name>importance</name><equals>=</equals><value>low</value></part></template>
<template><title>WikiProject Chemistry redirect</title></template>
<template><title>WikiProject Biography</title></template>
</value></part></template>
<template><title>WikiProject China</title></template>
</root>`;
				}
				return page;
			};
			jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( [
				{ displayName: 'Chemicals', templateName: 'WikiProject Chemicals' },
				{ displayName: 'China', templateName: 'WikiProject China' },
				{ displayName: 'Chemistry', templateName: 'WikiProject Chemistry' },
				{ displayName: 'Germany', templateName: 'WikiProject Germany' }
			] );
			AFCH.api.post = jest.fn();

			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchAccept' ).length );
			$( '#afchAccept' ).trigger( 'click' );
			await waitFor( () => $( '#newWikiProjects' ).length );

			expect( $( '#newWikiProjects' ).val() ).toEqual( [
				'WikiProject Chemicals', 'WikiProject Chemistry redirect', 'WikiProject China'
			] );
			expect( AFCH.api.post ).not.toHaveBeenCalled();
			expect( $( '#isBiography' ).prop( 'checked' ) ).toBe( true );
		} );

		it( 'does not show unrelated talk-page templates as WikiProjects', async () => {
			const Page = AFCH.Page;
			AFCH.Page = function ( title ) {
				const page = new Page( title );
				page.getShortDescription = () => $.Deferred().resolve( '' );
				if ( title === 'Draft talk:Example' ) {
					page.hasAdditionalData = true;
					page.additionalData.rawTemplateModel = `<root>
<template><title>WikiProject Afghanistan</title></template>
<template><title>WikiProject banner shell</title><part><name index="1"/><value>
<template><title>WikiProject Belgium</title></template>
</value></part></template>
<template><title>Random template</title></template>
</root>`;
				}
				return page;
			};
			jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( [
				{ displayName: 'Afghanistan', templateName: 'WikiProject Afghanistan' },
				{ displayName: 'Belgium', templateName: 'WikiProject Belgium' }
			] );

			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchAccept' ).length );
			$( '#afchAccept' ).trigger( 'click' );
			await waitFor( () => $( '#newWikiProjects' ).length );

			expect( $( '#newWikiProjects option:selected' ).map( function () {
				return $( this ).text();
			} ).get() ).toEqual( [ 'Afghanistan', 'Belgium' ] );
			expect( $( '#newWikiProjects option[value="Random template"]' ).length ).toBe( 0 );
			expect( $( '#newWikiProjects option[value="WikiProject banner shell"]' ).length ).toBe( 0 );
		} );

		it.each( [ true, false ] )( 'preselects unlisted banners when 2010s is %s in the project list', async ( has2010s ) => {
			const Page = AFCH.Page;
			AFCH.Page = function ( title ) {
				const page = new Page( title );
				page.getShortDescription = () => $.Deferred().resolve( '' );
				if ( title === 'Draft talk:Example' ) {
					page.hasAdditionalData = true;
					page.additionalData.rawTemplateModel = `<root>
<template><title>WikiProject Belgium</title></template>
<template><title>WikiProject banner shell</title><part><name>class</name><equals>=</equals><value>GA</value></part><part><name>1</name><equals>=</equals><value>
<template><title>WikiProject Guild of Copy Editors</title><part><name>user</name><equals>=</equals><value>Lfstevens</value></part><part><name>date</name><equals>=</equals><value>25 December 2021</value></part></template>
<template><title>WikiProject COVID-19</title></template>
<template><title>WikiProject Medicine</title></template>
<template><title>WikiProject Viruses</title></template>
<template><title>WikiProject Disaster management</title></template>
<template><title>WikiProject Death</title></template>
<template><title>WikiProject China</title></template>
<template><title>WikiProject 2010s</title></template>
</value></part></template>
<template><title>WikiProject Afghanistan</title></template>
</root>`;
				}
				return page;
			};
			const projectNames = [ 'Belgium', 'COVID-19', 'Medicine', 'Viruses', 'Disaster management', 'Death', 'China', 'Afghanistan' ];
			if ( has2010s ) {
				projectNames.push( '2010s' );
			}
			jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( projectNames.map( ( name ) => ( {
				displayName: name,
				templateName: 'WikiProject ' + name
			} ) ) );
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchAccept' ).length );
			$( '#afchAccept' ).trigger( 'click' );
			await waitFor( () => $( '#newWikiProjects' ).length );

			expect( $( '#newWikiProjects' ).val().sort() ).toEqual( [
				'Afghanistan', 'Belgium', 'COVID-19', 'China', 'Death', 'Disaster management',
				'Guild of Copy Editors', 'Medicine', 'Viruses', '2010s'
			].map( ( name ) => 'WikiProject ' + name ).sort() );
			expect( $( '#newWikiProjects option[value="WikiProject banner shell"]' ).length ).toBe( 0 );
			expect( $( '#newWikiProjects option[value="WikiProject Guild of Copy Editors"]' ).text() ).toBe( 'Guild of Copy Editors' );
		} );

		it.each( [
			[ [ 'WikiProject China', 'WikiProject Guild of Copy Editors' ], true, true, false ],
			[ [ 'WikiProject China' ], true, false, false ],
			[ [ 'WikiProject Guild of Copy Editors' ], false, true, false ],
			[ [ 'WikiProject Chemicals', 'WikiProject China' ], true, false, true ],
			[ [], false, false, false ]
		] )( 'removes only deselected projects with selection %j', async ( selected, keepsChina, keepsUnlisted, keepsChemicals ) => {
			const Page = AFCH.Page;
			const talkText = `{{WikiProject banner shell|class=Stub|
{{WikiProject Chemicals | importance = low }}
{{Other banner|importance=low}}
{{WikiProject Guild of Copy Editors|user=Example}}
}}
{{WikiProject China|importance=high}}`;
			AFCH.Page = function ( title ) {
				const page = new Page( title );
				page.getShortDescription = () => $.Deferred().resolve( '' );
				if ( title === 'Draft talk:Example' ) {
					page.hasAdditionalData = true;
					page.additionalData.rawTemplateModel = `<root>
<template><title>WikiProject banner shell</title><part><name index="1"/><value>
<template><title>WikiProject Chemicals </title></template>
<template><title>Other banner</title></template>
<template><title>WikiProject Guild of Copy Editors</title></template>
</value></part></template>
<template><title>WikiProject China</title></template>
</root>`;
				} else if ( title === 'Example' ) {
					page.getTalkPage = () => new AFCH.Page( 'Talk:Example' );
				} else if ( title === 'Talk:Example' ) {
					page.getText = () => $.Deferred().resolve( talkText );
				} else if ( title === 'Wikipedia:Articles for creation/recent' ) {
					page.getText = () => $.Deferred().resolve( '{{afc contrib|existing}}' );
				}
				return page;
			};
			jest.spyOn( mw.storage, 'getObject' ).mockReturnValue( [
				{ displayName: 'Chemicals', templateName: 'WikiProject Chemicals' },
				{ displayName: 'China', templateName: 'WikiProject China' }
			] );
			jest.spyOn( AFCH.actions, 'movePage' ).mockReturnValue( $.Deferred().resolve( { to: 'Example' } ) );

			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchAccept' ).length );
			$( '#afchAccept' ).trigger( 'click' );
			await waitFor( () => $( '#newWikiProjects' ).length );
			expect( $( '#newWikiProjects' ).val() ).toEqual( [
				'WikiProject Chemicals', 'WikiProject China', 'WikiProject Guild of Copy Editors'
			] );

			$( '#newWikiProjects' ).val( selected ).trigger( 'change' );
			$( '#notifyUser' ).prop( 'checked', false );
			$( '#afchSubmitForm' ).trigger( 'click' );

			await waitFor( () => editPage.mock.calls.some( ( call ) => call[ 0 ] === 'Talk:Example' ) );
			const articleText = editPage.mock.calls.find( ( call ) => call[ 0 ] === 'Example' )[ 1 ].contents;
			expect( articleText ).not.toMatch( /DEFAULTSORT|Category:(?:Living people|Year of birth missing)/ );
			const talkEdit = editPage.mock.calls.find( ( call ) => call[ 0 ] === 'Talk:Example' )[ 1 ].contents;
			expect( talkEdit.includes( '{{WikiProject Chemicals | importance = low }}' ) ).toBe( keepsChemicals );
			expect( talkEdit ).toContain( '{{Other banner|importance=low}}' );
			expect( talkEdit.includes( '{{WikiProject China|importance=high}}' ) ).toBe( keepsChina );
			expect( talkEdit.includes( '{{WikiProject Guild of Copy Editors|user=Example}}' ) ).toBe( keepsUnlisted );
			await waitFor( () => editPage.mock.calls.some( ( call ) => call[ 0 ] === 'Wikipedia:Articles for creation/recent' ) );
		} );
	} );

	describe( 'decline and reject workflow', () => {
		it( 'replaces the loading indicator when a decline preview loads or changes', async () => {
			const first = $.Deferred(), second = $.Deferred();
			jest.spyOn( AFCH, 'getReason' ).mockReturnValueOnce( first ).mockReturnValueOnce( second );
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineReason' ).length );
			$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );
			$( '#previewTrigger' ).trigger( 'click' );
			const $preview = $( '#previewContainer' );
			expect( $preview.find( '.afch-spinner' ) ).toHaveLength( 1 );
			first.resolve( 'First reason' );
			await waitFor( () => $preview.text() === 'First reason' );

			$( '#declineReason' ).val( [ 'adv' ] ).trigger( 'change' );
			expect( $preview.find( '.afch-spinner' ) ).toHaveLength( 1 );
			second.resolve( 'Second reason' );
			expect( $preview.text() ).toBe( 'Second reason' );
			expect( $preview.find( '.afch-spinner' ) ).toHaveLength( 0 );
		} );

		it( 'matches group headings and highlights matching option text', async () => {
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineReason-search' ).length );

			const $input = $( '#declineReason-search' );
			await search( $input, 'ArTiCle' );
			const $list = $( '#declineReason + .afch-multiselect .cdx-menu__listbox' );
			expect( $list.find( '.cdx-menu__group__label' ).text() ).toBe( 'Duplicate articles' );
			expect( $list.find( '[role=option]' ) ).toHaveLength( 3 );
			const $matches = $list.find( '.cdx-search-result-title__match' ).not( ':empty' );
			expect( $matches ).toHaveLength( 2 );
			expect( $matches.first().text() ).toBe( 'article' );
			$list.find( '[role=option]' ).last().trigger( 'click' );
			expect( $( '#declineReason' ).val() ).toEqual( [ 'dup' ] );

			await flushLookup();
			await search( $input, 'Duplicate articles' );
			expect( $list.find( '[aria-checked=true]' ).text() ).toContain( 'dup -' );
			await search( $input, 'article.*' );
			expect( $list.find( '.cdx-menu__no-results' ) ).toHaveLength( 1 );
			await search( $input, '' );
			expect( $list.find( '.cdx-search-result-title__match' ).text() ).toBe( '' );
		} );

		it( 'supports keyboard search, frequent reasons, and a two-reason limit', async () => {
			AFCH.userData.get.mockImplementation( ( key, fallback ) => key === 'decline-counts' ? { adv: 4, bio: 1 } : fallback );
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineReason-search' ).length );

			const $input = $( '#declineReason-search' ).trigger( 'focus' );
			const $list = $( '#declineReason + .afch-multiselect .cdx-menu__listbox' );
			expect( $list.find( '.cdx-menu__group__label' ).first().text() ).toBe( 'Frequently used' );
			await search( $input, 'frequent' );
			expect( $list.find( '.cdx-menu__group__label' ).text() ).toBe( 'Frequently used' );
			const $options = $list.find( '[role=option]' );
			expect( $options ).toHaveLength( 2 );
			await press( $input, 'ArrowDown' );
			expect( $input.attr( 'aria-activedescendant' ) ).toBe( $options[ 0 ].id );
			await press( $input, 'Enter' );
			expect( $( '#declineReason' ).val() ).toEqual( [ 'adv' ] );
			expect( $( '#declineTextarea' ).hasClass( 'hidden' ) ).toBe( false );
			await search( $input, 'duplicate of another' );
			await press( $input, 'ArrowDown' );
			await press( $input, 'Enter' );
			expect( $( '#declineReason' ).val() ).toEqual( [ 'adv', 'dup' ] );
			expect( $( '#textfieldWrapper2' ).hasClass( 'hidden' ) ).toBe( false );
			expect( $input.attr( 'placeholder' ) ).toBe( 'Two reasons selected' );
			expect( $input.attr( 'aria-expanded' ) ).toBe( 'false' );
			expect( $input.attr( 'maxlength' ) ).toBe( '0' );
			const $chips = $( '#declineReason + .afch-multiselect .cdx-input-chip' );
			expect( $chips.length ).toBe( 2 );
			$chips.last().find( 'button' ).trigger( 'click' );
			await flushLookup();
			expect( $( '#declineReason' ).val() ).toEqual( [ 'adv' ] );
			await search( $input, 'xyz' );
			expect( $list.text() ).toContain( 'custom' );
			expect( $input.attr( 'aria-activedescendant' ) ).toBeUndefined();
			await press( $input, 'Escape' );
			expect( $input.attr( 'aria-expanded' ) ).toBe( 'false' );

			$( '#declineRejectReject' ).trigger( 'click' );
			await search( $( '#rejectReason-search' ), 'hoax' );
			$( '#rejectReason + .afch-multiselect .cdx-menu__listbox [role=option]' ).trigger( 'click' );
			expect( $( '#rejectReason' ).val() ).toEqual( [ 'j' ] );
			expect( $( '#rejectTextarea' ).hasClass( 'hidden' ) ).toBe( false );
		} );

		it( 'hides the invitation option without changing it when notification is unticked', async () => {
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineNotifyUser' ).length );
			$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );

			expect( $( '#inviteToTeahouseWrapper' ).hasClass( 'hidden' ) ).toBe( false );
			$( '#declineNotifyUser' ).prop( 'checked', false ).trigger( 'change' );
			expect( $( '#inviteToTeahouseWrapper' ).hasClass( 'hidden' ) ).toBe( true );
			expect( $( '#inviteToTeahouse' ).prop( 'checked' ) ).toBe( true );
			$( '#declineReason' ).val( [ 'adv' ] ).trigger( 'change' );
			expect( $( '#inviteToTeahouseWrapper' ).hasClass( 'hidden' ) ).toBe( true );
			$( '#declineNotifyUser' ).prop( 'checked', true ).trigger( 'change' );
			expect( $( '#inviteToTeahouseWrapper' ).hasClass( 'hidden' ) ).toBe( false );
			expect( $( '#inviteToTeahouse' ).prop( 'checked' ) ).toBe( true );
		} );

		it( 'previews a decline comment once per typing pause after changing the reason repeatedly', async () => {
			AFCH.api.parse = jest.fn( () => $.Deferred().resolve( '' ) );
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineTextarea' ).length );
			$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );
			$( '#declineReason' ).val( [ 'adv' ] ).trigger( 'change' );
			$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );

			jest.useFakeTimers();
			try {
				$( '#declineTextarea' ).val( 'Some text' ).trigger( 'keyup' );
				jest.advanceTimersByTime( 500 );
				expect( AFCH.api.parse ).toHaveBeenCalledTimes( 1 );

				$( '#rejectReason' ).val( [ 'n' ] ).trigger( 'change' );
				$( '#rejectReason' ).val( [ 'n' ] ).trigger( 'change' );
				$( '#rejectTextarea' ).val( 'Some text' ).trigger( 'keyup' );
				jest.advanceTimersByTime( 500 );
				expect( AFCH.api.parse ).toHaveBeenCalledTimes( 2 );
			} finally {
				jest.useRealTimers();
			}
		} );

		it.each( [
			[ 'decline', false ],
			[ 'decline', true ],
			[ 'reject', false ],
			[ 'reject', true ]
		] )( '%s with notify=%s respects the selected checkbox', async ( action, notify ) => {
			await waitFor( () => $( '#afch-launch' ).length );
			$( '#afch-launch' ).trigger( 'click' );
			await waitFor( () => $( '#afchDecline' ).length );
			$( '#afchDecline' ).trigger( 'click' );
			await waitFor( () => $( '#declineNotifyUser' ).length );

			$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );
			$( '#rejectReason' ).val( [ 'n' ] ).trigger( 'change' );
			if ( action === 'reject' ) {
				$( '#declineRejectReject' ).trigger( 'click' );
			}
			$( '#declineNotifyUser' ).prop( 'checked', action === 'decline' ? notify : !notify );
			$( '#rejectNotifyUser' ).prop( 'checked', action === 'reject' ? notify : !notify );
			$( '#csdSubmission' ).prop( 'checked', true );
			$( '#afchSubmitForm' ).trigger( 'click' );

			await waitFor( () => AFCH.actions.logCSD.mock.calls.length );
			if ( notify ) {
				await waitFor( () => editPage.mock.calls.length === 2 );
			} else {
				await new Promise( ( resolve ) => {
					setTimeout( resolve, 30 );
				} );
			}
			const editedTitles = editPage.mock.calls.map( ( call ) => call[ 0 ] );
			expect( editedTitles ).toEqual( notify ? [ 'Draft:Example', 'User talk:Author' ] : [ 'Draft:Example' ] );
			expect( getCategories ).toHaveBeenCalledTimes( notify && action === 'decline' ? 1 : 0 );
			if ( notify ) {
				expect( editPage.mock.calls[ 1 ][ 1 ].contents ).toContain( action === 'decline' ? 'Afc decline' : 'Afc reject' );
				expect( editPage.mock.calls[ 1 ][ 1 ].contents.includes( 'Teahouse/AfC invitation' ) ).toBe( action === 'decline' );
			}
			expect( AFCH.actions.logCSD ).toHaveBeenCalledWith( expect.objectContaining( {
				usersNotified: notify ? [ 'Author' ] : []
			} ) );
		} );
	} );

	it( 'allows a comment after the reviewer declines without reloading', async () => {
		let hasOwnEdit = false;
		editPage.mockImplementation( () => {
			hasOwnEdit = true;
		} );
		AFCH.api.parse = jest.fn( () => $.Deferred().resolve( '' ) );
		AFCH.api.get.mockImplementation( ( params ) => {
			if ( params.revids ) {
				return $.Deferred().resolve( {
					query: { pages: [ { revisions: [ { timestamp: '2024-01-01T00:00:00Z' } ] } ] }
				} );
			}
			if ( params.rvstart ) {
				return $.Deferred().resolve( {
					query: {
						pages: [ {
							revisions: hasOwnEdit && params.rvexcludeuser !== 'Reviewer' ?
								[ { user: 'Reviewer' } ] : []
						} ]
					}
				} );
			}
			return $.Deferred();
		} );

		await waitFor( () => $( '#afch-launch' ).length );
		$( '#afch-launch' ).trigger( 'click' );
		await waitFor( () => $( '#afchDecline' ).length );
		$( '#afchDecline' ).trigger( 'click' );
		await waitFor( () => $( '#declineReason' ).length );
		$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );
		$( '#declineNotifyUser' ).prop( 'checked', false );
		$( '#afchSubmitForm' ).trigger( 'click' );

		await waitFor( () => editPage.mock.calls.length === 1 || $( '#afchEditConflict' ).text() );
		expect( editPage ).toHaveBeenCalledTimes( 1 );

		$( '.back-link' ).trigger( 'click' );
		await waitFor( () => $( '#afchComment' ).length );
		$( '#afchComment' ).trigger( 'click' );
		await waitFor( () => $( '#commentText' ).length );
		$( '#commentText' ).val( 'Another comment' ).trigger( 'keyup' );
		await new Promise( ( resolve ) => {
			setTimeout( resolve, 550 );
		} );
		$( '#afchSubmitForm' ).trigger( 'click' );

		await waitFor( () => editPage.mock.calls.length === 2 || $( '#afchEditConflict' ).text() );
		expect( editPage ).toHaveBeenCalledTimes( 2 );
		const revisionChecks = AFCH.api.get.mock.calls
			.map( ( call ) => call[ 0 ] )
			.filter( ( request ) => request.rvstart );
		expect( revisionChecks ).toHaveLength( 2 );
		expect( revisionChecks.map( ( request ) => request.rvexcludeuser ) ).toEqual( [ 'Reviewer', 'Reviewer' ] );
		expect( $( '#afchEditConflict' ).text() ).toBe( '' );
	} );

	it( 'treats another user\'s edit as an edit conflict', async () => {
		AFCH.api.get.mockImplementation( ( params ) => {
			if ( params.revids ) {
				return $.Deferred().resolve( {
					query: { pages: [ { revisions: [ { timestamp: '2024-01-01T00:00:00Z' } ] } ] }
				} );
			}
			if ( params.rvstart ) {
				return $.Deferred().resolve( {
					query: { pages: [ { revisions: [ { user: 'OtherUser' } ] } ] }
				} );
			}
			return $.Deferred();
		} );

		await waitFor( () => $( '#afch-launch' ).length );
		$( '#afch-launch' ).trigger( 'click' );
		await waitFor( () => $( '#afchDecline' ).length );
		$( '#afchDecline' ).trigger( 'click' );
		await waitFor( () => $( '#declineReason' ).length );
		$( '#declineReason' ).val( [ 'bio' ] ).trigger( 'change' );
		$( '#afchSubmitForm' ).trigger( 'click' );

		await waitFor( () => $( '#afchEditConflict' ).text() );
		expect( editPage ).not.toHaveBeenCalled();
	} );
} );
