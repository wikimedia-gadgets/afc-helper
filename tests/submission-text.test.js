/**
 * Tests for src/js/submission-text.js
 */

/* eslint-env jest, node */
/* eslint-disable quotes */

describe( 'AFCH.Text.updateAfcTemplates', () => {
	it( 'places AfC templates at the top of the wikitext', () => {
		const text = new AFCH.Text( '{{Short description|Example}}\nLead.' );
		expect( text.updateAfcTemplates( '{{AfC submission|t}}' ) ).toBe(
			'{{AfC submission|t}}\n{{Short description|Example}}\nLead.\n'
		);
	} );
} );

describe( 'AFCH.Text.updateCategories', () => {
	it( 'replaces categories in the categories section', () => {
		const text = new AFCH.Text(
			'{{DEFAULTSORT:Example}}\n{{example-stub}}\nLead.\n[[Category:Old]]'
		);
		expect( text.updateCategories( [ 'People' ] ) ).toBe(
			'{{DEFAULTSORT:Example}}\n\n[[Category:People]]\n\n' +
			'{{example-stub}}\nLead.\n'
		);
	} );

	it( 'removes existing categories when none are selected', () => {
		const text = new AFCH.Text( 'Lead.\n[[Category:Old]]' );
		expect( text.updateCategories( [] ) ).toBe( 'Lead.\n' );
	} );
} );

describe( 'AFCH.Text.updateShortDescription', () => {
	it( 'places short descriptions in MOS order', () => {
		const text = new AFCH.Text( '{{About|Example}}\n{{Infobox person}}\nLead.' );
		text.updateShortDescription( '', 'Summary' );
		expect( text.get() ).toBe(
			'{{Short description|Summary}}\n{{About|Example}}\n{{Infobox person}}\nLead.\n'
		);
	} );
} );

describe( 'AFCH.Text.addWikitextToSection', () => {
	it( 'inserts wikitext in the requested section', () => {
		const text = new AFCH.Text( '{{Short description|Example}}\n{{Infobox person}}\nLead.\n\n[[Category:People]]' );
		const result = text.addWikitextToSection( '{{Copy edit}}', 'maintenanceTags' );
		expect( result ).toBe(
			'{{Short description|Example}}\n\n{{Copy edit}}\n\n{{Infobox person}}\nLead.\n\n[[Category:People]]\n'
		);
		expect( text.get() ).toBe( result );
	} );

} );

describe( 'AFCH.Text.getActiveWikitext', () => {
	it( 'excludes comments and literal tags without modifying the original', () => {
		const wikicode = '<!-- skip -->\n<nowiki>skip</nowiki>\nLead.';
		const text = new AFCH.Text( wikicode );
		expect( text.getActiveWikitext() ).toBe( '\n\nLead.' );
		expect( text.get() ).toBe( wikicode );
	} );
} );

describe( 'AFCH.Text.getDefaultSort and removeDefaultSort', () => {
	it( 'returns the first sort key outside comments and literal tags', () => {
		const text = new AFCH.Text( '<!-- {{DEFAULTSORT:Skip}} -->\nLead.\n{{DEFAULTSORT:Doe, John}}\n{{DEFAULTSORT:Roe, Jane}}' );
		expect( text.getDefaultSort() ).toBe( 'Doe, John' );
		expect( new AFCH.Text( '{{defaultsort|Doe, John|noreplace}}' ).getDefaultSort() ).toBe( 'Doe, John' );
		expect( new AFCH.Text( 'Lead.' ).getDefaultSort() ).toBe( '' );
	} );

	it( 'removes every DEFAULTSORT template and its line', () => {
		const text = new AFCH.Text( 'Lead.\n{{DEFAULTSORT:Doe, John}}\n{{DEFAULTSORT|Roe, Jane}}\n[[Category:People]]' );
		text.removeDefaultSort();
		expect( text.get() ).toBe( 'Lead.\n[[Category:People]]' );
	} );

	it( 'keeps DEFAULTSORT examples in comments and literal tags', () => {
		const wikicode = '<!-- {{DEFAULTSORT:Comment}} -->\nLead.\n<nowiki>{{DEFAULTSORT:Literal}}</nowiki>\n{{DEFAULTSORT:Doe, John}}\n{{DEFAULTSORT:Roe, Jane}}';
		const text = new AFCH.Text( wikicode );
		text.removeDefaultSort();
		expect( text.get() ).toBe( '<!-- {{DEFAULTSORT:Comment}} -->\nLead.\n<nowiki>{{DEFAULTSORT:Literal}}</nowiki>\n' );
	} );
} );

describe( 'AFCH.Text.addUncategorizedTag', () => {
	it( 'places uncategorized after defaultsort and before stubs', () => {
		const text = new AFCH.Text( '{{Short description|Example}}\n{{About|Example}}\n{{Infobox person}}\nLead.\n\n{{DEFAULTSORT:Example}}\n{{example-stub}}' );
		expect( text.addUncategorizedTag() ).toBe(
			'{{Short description|Example}}\n{{About|Example}}\n' +
			'{{Infobox person}}\nLead.\n\n{{DEFAULTSORT:Example}}\n\n' +
			'{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n{{example-stub}}\n'
		);
	} );

	it( 'replaces improve-categories with uncategorized', () => {
		const text = new AFCH.Text( 'Lead.\n\n{{Improve categories}}\n{{example-stub}}' );
		expect( text.addUncategorizedTag() ).toBe(
			'Lead.\n\n{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n' +
			'\n{{example-stub}}\n'
		);
	} );

	it( 'removes improve-categories tags with nested parameters without disturbing other templates', () => {
		const text = new AFCH.Text( 'Lead.\n\n{{Improve_categories|date=November 2020}}\n{{example-stub}}' );
		expect( text.addUncategorizedTag() ).toBe(
			'Lead.\n\n{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n{{example-stub}}\n'
		);
	} );

	it( 'removes an existing uncategorized tag when categories are present', () => {
		const text = new AFCH.Text( '{{Uncategorized|date=May 2020}}\nLead.\n[[Category:Example|Sort]]' );
		expect( text.addUncategorizedTag() ).toBe( '' );
		expect( text.get() ).toBe( 'Lead.\n[[Category:Example|Sort]]' );
	} );

	it( 'ignores commented and literal categories and tags', () => {
		const text = new AFCH.Text( '<!-- {{Uncategorized}} [[Category:Example]] -->\n<nowiki>[[Category:Example]]</nowiki>\nLead.' );
		const result = text.addUncategorizedTag();
		expect( result ).toContain( '{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}' );
	} );

	it( 'does not tag a categorized article', () => {
		const text = new AFCH.Text( 'Lead.\n[[Category:Example]]' );
		expect( text.addUncategorizedTag() ).toBe( '' );
		expect( text.get() ).toBe( 'Lead.\n[[Category:Example]]' );
	} );

	it( 'removes uncategorized tags while retaining examples in comments', () => {
		const text = new AFCH.Text( '{{Uncategorized|date={{date|2020}}}}\n<!-- {{Uncategorized}} -->\nLead.\n[[Category:Example]]' );
		expect( text.addUncategorizedTag() ).toBe( '' );
		expect( text.get() ).toBe( '<!-- {{Uncategorized}} -->\nLead.\n[[Category:Example]]' );
	} );

	it( 'adds the uncategorized tag to an uncategorized article', () => {
		const text = new AFCH.Text( 'Lead.' );
		const result = text.addUncategorizedTag();
		expect( result ).toContain( '{{Uncategorized|date=' );
	} );
} );

describe( 'AFCH.Text.updateOrphanTag', () => {
	it( 'replaces existing orphan tags in the maintenance section when there are no backlinks', () => {
		const text = new AFCH.Text(
			'{{Short description|Example}}\n{{Orphan|date=November 2020}}\n{{Infobox person}}\nLead.\n{{orphan}}'
		);
		expect( text.updateOrphanTag( false ) ).toBe(
			'{{Short description|Example}}\n\n{{Orphan|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n' +
			'{{Infobox person}}\nLead.\n'
		);
	} );

	it( 'removes existing orphan tags when backlinks exist without removing examples', () => {
		const text = new AFCH.Text( '{{Orphan}}\n<!-- {{Orphan}} -->\n<nowiki>{{Orphan}}</nowiki>\nLead.' );
		expect( text.updateOrphanTag( true ) ).toBe( '<!-- {{Orphan}} -->\n<nowiki>{{Orphan}}</nowiki>\nLead.' );
	} );

	it( 'adds the orphan tag outside comments containing an orphan example', () => {
		const text = new AFCH.Text( '<!-- Example: {{Orphan}} -->\n{{Infobox person}}\nLead.' );
		expect( text.updateOrphanTag( false ) ).toBe(
			'<!-- Example: {{Orphan}} -->\n\n{{Orphan|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}\n\n' +
			'{{Infobox person}}\nLead.\n'
		);
	} );
} );

describe( 'AFCH.Text.cleanUp - isAccept = true', () => {
	it( 'should clean up {{Draft categories|[[Category:Test]]}} when isAccept is true', () => {
		const wikicode = '{{Draft categories|[[Category:Test]]}}';
		const isAccept = true;
		const expectedOutput = '[[Category:Test]]';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should clean up {{draft categories|[[Category:Test]]}} (case insensitive) when isAccept is true', () => {
		const wikicode = '{{draft categories|[[Category:Test]]}}';
		const isAccept = true;
		const expectedOutput = '[[Category:Test]]';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should clean up {{Draftcat|[[Category:Test]]}} when isAccept is true', () => {
		const wikicode = '{{Draftcat|[[Category:Test]]}}';
		const isAccept = true;
		const expectedOutput = '[[Category:Test]]';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should clean up multiple categories in {{Draft categories}} when isAccept is true', () => {
		const wikicode = '{{Draft categories|[[Category:Test1]] [[Category:Test2]]}}';
		const isAccept = true;
		const expectedOutput = '[[Category:Test1]] [[Category:Test2]]';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should clean up {{Draft categories}} with text outside the template when isAccept is true', () => {
		const wikicode = 'Some text {{Draft categories|[[Category:Test]]}} more text';
		const isAccept = true;
		const expectedOutput = 'Some text [[Category:Test]] more text';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not alter non-draft templates', () => {
		const wikicode = '{{NonDraft|[[Category:Test]]}}';
		const isAccept = true;
		const expectedOutput = '{{NonDraft|[[Category:Test]]}}';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle empty input', () => {
		const wikicode = '';
		const isAccept = true;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( '' );
	} );

	it( 'should remove <!-- Important, do not remove this line... --> when accepting', () => {
		const wikicode =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}<!-- Important, do not remove this line before article has been created. -->
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const isAccept = true;
		const expectedOutput =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should remove <!-- Important, do not remove anything above this line... --> when accepting', () => {
		const wikicode =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}<!-- Important, do not remove anything above this line before article has been created. -->
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const isAccept = true;
		const expectedOutput =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should remove <!-- Do not remove this line! --> when accepting', () => {
		const wikicode =
`{{AFC submission|||u=172.116.210.112|ns=118|ts=20210128174245}}
<!-- Do not remove this line! -->{{short description|Upcoming American supernatural horror film}}
`;
		const isAccept = true;
		const expectedOutput =
`{{AFC submission|||u=172.116.210.112|ns=118|ts=20210128174245}}
{{short description|Upcoming American supernatural horror film}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );
} );

describe( 'AFCH.Text.cleanUp - isAccept = false', () => {
	it( 'should not clean up {{Draft categories|[[Category:Test]]}} when isAccept is false', () => {
		const wikicode = '{{Draft categories|[[Category:Test]]}}';
		const isAccept = false;
		const expectedOutput = '{{Draft categories|[[:Category:Test]]}}';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not clean up {{draft categories|[[Category:Test]]}} (case insensitive) when isAccept is false', () => {
		const wikicode = '{{draft categories|[[Category:Test]]}}';
		const isAccept = false;
		const expectedOutput = '{{draft categories|[[:Category:Test]]}}';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not clean up {{Draftcat|[[Category:Test]]}} when isAccept is false', () => {
		const wikicode = '{{Draftcat|[[Category:Test]]}}';
		const isAccept = false;
		const expectedOutput = '{{Draftcat|[[:Category:Test]]}}';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not clean up {{Draft categories}} without categories when isAccept is false', () => {
		const wikicode = '{{Draft categories}}';
		const isAccept = false;
		const expectedOutput = '{{Draft categories}}';
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not remove <!-- Important, do not remove this line... --> when declining', () => {
		const wikicode =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}<!-- Important, do not remove this line before article has been created. -->
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const isAccept = false;
		const expectedOutput =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}<!-- Important, do not remove this line before article has been created. -->
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not remove <!-- Important, do not remove anything above this line... --> when declining', () => {
		const wikicode =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}<!-- Important, do not remove anything above this line before article has been created. -->
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const isAccept = false;
		const expectedOutput =
`{{AfC submission|t||ts=20220716175214|u=Guillermind81|ns=118|demo=}}<!-- Important, do not remove anything above this line before article has been created. -->
{{short description|Astronomical treatise by Christiaan Huygens}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not remove <!-- Do not remove this line! --> when declining', () => {
		const wikicode =
`{{AFC submission|||u=172.116.210.112|ns=118|ts=20210128174245}}
<!-- Do not remove this line! -->{{short description|Upcoming American supernatural horror film}}
`;
		const isAccept = false;
		const expectedOutput =
`{{AFC submission|||u=172.116.210.112|ns=118|ts=20210128174245}}
<!-- Do not remove this line! -->{{short description|Upcoming American supernatural horror film}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - one line', () => {
		const wikicode =
`{{Draft categories|[[Category:Jurassic Park characters]]}}
`;
		const isAccept = false;
		const expectedOutput =
`{{Draft categories|[[Category:Jurassic Park characters]]}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - multiple lines 1', () => {
		const wikicode =
`{{Draft categories|[[Category:Jurassic Park characters]]
[[Category:Fictional clones]]}}
`;
		const isAccept = false;
		const expectedOutput =
`{{Draft categories|[[Category:Jurassic Park characters]]
[[Category:Fictional clones]]}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - multiple lines 2', () => {
		const wikicode =
`{{Draft categories|
[[Category:Jurassic Park characters]]
[[Category:Fictional clones]]}}
`;
		const isAccept = false;
		const expectedOutput =
`{{Draft categories|
[[Category:Jurassic Park characters]]
[[Category:Fictional clones]]}}
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - no trailing newline 1', () => {
		const wikicode =
`{{Draft categories|[[Category:Jurassic Park characters]]}}`;
		const isAccept = false;
		const expectedOutput =
`{{Draft categories|[[Category:Jurassic Park characters]]}}`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - no trailing newline 2', () => {
		const wikicode =
`{{Draft categories|
[[Category:Jurassic Park characters]]
}}`;
		const isAccept = false;
		const expectedOutput =
`{{Draft categories|
[[Category:Jurassic Park characters]]
}}`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - no trailing newline 3', () => {
		const wikicode =
`{{Draft categories|
[[Category:Jurassic Park characters]]
[[Category:Jurassic Park characters 2]]
}}`;
		const isAccept = false;
		const expectedOutput =
`{{Draft categories|
[[Category:Jurassic Park characters]]
[[Category:Jurassic Park characters 2]]
}}`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should handle {{Draft categories}} - multiple {{Draft categories}}', () => {
		const wikicode =
`[[Category:Test1]]

{{Draft categories|
[[Category:Adam]]
[[Category:Bob]]
}}

[[Category:Test2]]

{{Draft categories|
[[Category:Claire]]
[[Category:David]]
}}

[[Category:Test3]]
`;
		const isAccept = false;
		const expectedOutput =
`[[:Category:Test1]]

{{Draft categories|
[[Category:Adam]]
[[Category:Bob]]
}}

[[:Category:Test2]]

{{Draft categories|
[[Category:Claire]]
[[Category:David]]
}}

[[:Category:Test3]]
`;
		const output = ( new AFCH.Text( wikicode ) ).cleanUp( isAccept );
		expect( output ).toBe( expectedOutput );
	} );
} );

describe( 'AFCH.Text with crafted wikitext', () => {
	// Before these regexes were fixed, each of these took from several seconds to practically forever.
	it.each( [
		[ 'categories in an HTML comment', '<!-- ' + '[[Category:A]]'.repeat( 200 ) + ' x -->' ],
		[ 'categories in {{Draftcat}}', '{{Draftcat|' + '[[Category:A]] '.repeat( 200 ) + 'x}}' ],
		[ 'spaces in an unclosed <ref>', '<ref' + ' '.repeat( 2000 ) ],
		[ 'spaces in an unclosed <ref> after </ref>', '</ref><ref' + ' '.repeat( 2000 ) ],
		[ 'an unclosed {{AfC submission}}', '{{AfC submission|' + 'a'.repeat( 2000 ) + '{' ]
	] )( 'quickly handles %s', ( name, wikicode ) => {
		const start = Date.now();
		new AFCH.Text( wikicode ).cleanUp( true );
		new AFCH.Text( wikicode ).cleanUp( false );
		new AFCH.Text( wikicode ).removeAfcTemplates();
		expect( Date.now() - start ).toBeLessThan( 2000 );
	} );

	it( 'unwraps categories that are separated by text', () => {
		expect( new AFCH.Text( '{{Draftcat|[[Category:A]], [[Category:B]]}}' ).cleanUp( true ) ).toBe( '[[Category:A]], [[Category:B]]' );
		expect( new AFCH.Text( '<!-- [[Category:A]], [[Category:B]] -->' ).cleanUp( true ) ).toBe( '[[Category:A]], [[Category:B]] ' );
	} );

	it( 'inserts replacement patterns in links literally', () => {
		const link = "[https://en.wikipedia.org/wiki/A$' b]";
		expect( new AFCH.Text( [ link, link, link ].join( ' ' ) ).cleanUp( true ) )
			.toBe( "[[A$'|b]] [[A$'|b]] [[A$'|b]]" );
	} );

	it( 'inserts replacement patterns in {{Draft categories}} literally', () => {
		const wikicode = "{{Draft categories|\n[[Category:A$']]\n}}\nText";
		expect( new AFCH.Text( wikicode ).cleanUp( false ) ).toBe( wikicode );
	} );

	it( 'converts links with invalid percent-encoding', () => {
		expect( new AFCH.Text( '[https://en.wikipedia.org/wiki/100%_A 50% b]' ).cleanUp( true ) ).toBe( '[[100% A|50% b]]' );
	} );
} );

describe( 'AFCH.Text.removeAfcTemplates', () => {
	it( 'should do nothing to normal text', () => {
		const wikicode = 'Test';
		const expectedOutput = 'Test';
		const output = ( new AFCH.Text( wikicode ) ).removeAfcTemplates();
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should remove unsubmitted draft templates', () => {
		const wikicode = '{{AfC submission|t}}';
		const expectedOutput = '';
		const output = ( new AFCH.Text( wikicode ) ).removeAfcTemplates();
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should remove declined draft templates', () => {
		const wikicode = '{{AFC submission|d|neo|u=Carljames19844|ns=118|decliner=AlphaBetaGamma|declinets=20251205094917|ts=20251205094647}}';
		const expectedOutput = '';
		const output = ( new AFCH.Text( wikicode ) ).removeAfcTemplates();
		expect( output ).toBe( expectedOutput );
	} );

	it( 'should not duplicate AfC comments with a reply inside the template when updating', () => {
		const comment = '{{AfC comment|1=Reviewer comment ~~~~\nResponse: I disagree.}}',
			output = ( new AFCH.Text( comment ) ).updateAfcTemplates( comment );
		expect( output.match( /\{\{\s*afc comment/gi ) ).toHaveLength( 1 );
	} );

	it( 'should remove AfC comments with additional parameters', () => {
		const wikicode = '{{AfC comment|1=Reviewer comment 12:00, 1 January 2024 (UTC)|2=Author reply}}';
		const output = ( new AFCH.Text( wikicode ) ).removeAfcTemplates();
		expect( output ).toBe( '' );
	} );

	it( 'should remove {{AfC submission/draft}} templates', () => {
		const wikicode = '{{AfC submission/draft}}';
		const expectedOutput = '';
		const output = ( new AFCH.Text( wikicode ) ).removeAfcTemplates( wikicode );
		expect( output ).toBe( expectedOutput );
	} );
} );

describe( 'AFCH.Text.cleanUp - punctuation after references', () => {
	it.each( [
		[ 'does not move it to a reference in another paragraph', 'First.<ref>a</ref>\n\nSecond<ref>b</ref>.', 'First.<ref>a</ref>\n\nSecond.<ref>b</ref>' ],
		[ 'does not move it to an earlier reference on the same line', 'One<ref>a</ref> two<ref>b</ref>.', 'One<ref>a</ref> two.<ref>b</ref>' ],
		[ 'handles references that contain URLs and templates', 'One<ref>{{cite web|url=http://a.b/c}}</ref>.\nTwo<ref name="x/y">http://a.b/c</ref>,', 'One.<ref>{{cite web|url=http://a.b/c}}</ref>\nTwo,<ref name="x/y">http://a.b/c</ref>' ],
		[ 'moves it before all adjacent references', 'One<ref>a</ref><ref name="b" />.', 'One.<ref>a</ref><ref name="b" />' ],
		[ 'keeps all of the punctuation', 'One<ref>a</ref>?!', 'One?!<ref>a</ref>' ],
		[ 'does not add punctuation twice', 'One.<ref>a</ref>.', 'One.<ref>a</ref>.' ],
		[ 'ignores punctuation in the middle of a line', 'One<ref>a</ref>, two', 'One<ref>a</ref>, two' ]
	] )( '%s', ( name, wikicode, expected ) => {
		expect( new AFCH.Text( wikicode ).cleanUp( false ) ).toBe( expected );
	} );

	it.each( [
		[ 'unclosed references', '<ref>'.repeat( 5000 ) ],
		[ 'adjacent references', '<ref>a</ref>'.repeat( 5000 ) + 'x' ],
		[ 'spaces', 'a' + ' '.repeat( 5000 ) + '<ref>a</ref>' ]
	] )( 'quickly handles many %s', ( name, wikicode ) => {
		const start = Date.now();
		new AFCH.Text( '' ).movePunctuationBeforeRefs( wikicode );
		expect( Date.now() - start ).toBeLessThan( 2000 );
	} );
} );

describe( 'AFCH.Text.cleanUp - {{Draft article}}', () => {
	it.each( [
		'{{Draft article|subject=bio}}',
		'{{Draft article|Example}}',
		'{{Draft|subject=bio}}',
		'{{Draft}}'
	] )( 'removes %s without removing the text after it', ( template ) => {
		const article = 'Lead.\n\n== References ==\n{{reflist}}\n\nLast line.';
		expect( new AFCH.Text( template + '\n' + article ).cleanUp( true ) ).toBe( article );
	} );
} );

describe( 'AFCH.Text.updateShortDescription with {{Short description|none}}', () => {
	it.each( [
		[ 'keeps it if the field is left blank', '{{Short description|none}}\nLead.', '', '', '{{Short description|none}}\nLead.' ],
		[ 'replaces it if a description is entered', '{{Short description|none}}\nLead.', '', 'New', '{{Short description|New}}\n\nLead.\n' ],
		[ 'still removes a description that the reviewer deleted', '{{Short description|Old}}\nLead.', 'Old', '', 'Lead.' ]
	] )( '%s', ( name, wikicode, existing, entered, expected ) => {
		const text = new AFCH.Text( wikicode );
		text.updateShortDescription( existing, entered );
		expect( text.get() ).toBe( expected );
	} );
} );
