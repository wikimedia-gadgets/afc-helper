// <nowiki>
( function () {
	function normalizeTemplateName( name ) {
		return name.replace( /_/g, ' ' ).replace( /\s+/g, ' ' ).trim().toLowerCase();
	}

	function findTemplateRanges( wikicode ) {
		const tokens = /<!--|<(?:nowiki|pre|source|syntaxhighlight|math)\b[^>]*>|\{\{\{|\{\{|\}\}\}|\}\}/gi;
		const stack = [];
		const ranges = [];
		let token;
		while ( ( token = tokens.exec( wikicode ) ) ) {
			const text = token[ 0 ];
			if ( text === '<!--' ) {
				const end = wikicode.indexOf( '-->', tokens.lastIndex );
				tokens.lastIndex = end === -1 ? wikicode.length : end + 3;
			} else if ( text.charAt( 0 ) === '<' ) {
				if ( !/\/\s*>$/.test( text ) ) {
					const tag = text.match( /^<(\w+)/ )[ 1 ];
					const close = new RegExp( '<\\/' + tag + '\\s*>', 'gi' );
					close.lastIndex = tokens.lastIndex;
					const end = close.exec( wikicode );
					tokens.lastIndex = end ? close.lastIndex : wikicode.length;
				}
			} else if ( text === '{{{' || text === '{{' ) {
				stack.push( { start: token.index, parameter: text === '{{{' } );
			} else if ( stack.length ) {
				const top = stack[ stack.length - 1 ];
				if ( top.parameter && text === '}}' ) {
					continue;
				}
				if ( !top.parameter && text === '}}}' ) {
					tokens.lastIndex--;
				}
				stack.pop();
				if ( !top.parameter ) {
					const name = wikicode.slice( top.start + 2, tokens.lastIndex ).match( /^\s*(?:template\s*:\s*)?([^{}|]+?)(?=\s*(?:\||}}))/i );
					if ( name ) {
						ranges.push( { start: top.start, end: tokens.lastIndex, name: normalizeTemplateName( name[ 1 ] ) } );
					}
				}
			}
		}
		return ranges.sort( ( a, b ) => a.start - b.start || b.end - a.end );
	}

	function splitTemplateParts( wikicode, separator ) {
		const parts = [];
		const tokens = /<!--|<(?:nowiki|pre|source|syntaxhighlight|math)\b[^>]*>|\{\{\{|\{\{|\}\}\}|\}\}|\[\[|\]\]|\||=/gi;
		const stack = [];
		let start = 0, token;
		while ( ( token = tokens.exec( wikicode ) ) ) {
			const text = token[ 0 ];
			if ( text === '<!--' ) {
				const end = wikicode.indexOf( '-->', tokens.lastIndex );
				tokens.lastIndex = end === -1 ? wikicode.length : end + 3;
			} else if ( text.charAt( 0 ) === '<' ) {
				if ( !/\/\s*>$/.test( text ) ) {
					const close = new RegExp( '<\\/' + text.match( /^<(\w+)/ )[ 1 ] + '\\s*>', 'gi' );
					close.lastIndex = tokens.lastIndex;
					tokens.lastIndex = close.exec( wikicode ) ? close.lastIndex : wikicode.length;
				}
			} else if ( text === '{{' || text === '{{{' || text === '[[' ) {
				stack.push( text );
			} else if ( text === separator && !stack.length ) {
				parts.push( wikicode.slice( start, token.index ) );
				start = tokens.lastIndex;
			} else if ( ( text === '}}' && stack[ stack.length - 1 ] === '{{' ) ||
				( text === '}}}' && stack[ stack.length - 1 ] === '{{{' ) ||
				( text === ']]' && stack[ stack.length - 1 ] === '[[' ) ) {
				stack.pop();
			} else if ( text === '}}}' && stack[ stack.length - 1 ] === '{{' ) {
				stack.pop();
				tokens.lastIndex--;
			}
		}
		parts.push( wikicode.slice( start ) );
		return parts;
	}

	const bannerShellNames = (
		'WikiProject banner shell|WikiProjectBanners|WikiProject Banners|WPB|WPBS|WikiProject cooperation shell|' +
		'Wikiprojectbannershell|WikiProject Banner Shell|Wpb|WPBannerShell|Wpbs|Wikiprojectbanners|' +
		'WP Banner Shell|WP banner shell|Bannershell|Wikiproject banner shell|WIkiProjectBanner Shell|' +
		'WikiProjectBannerShell|WikiProject BannerShell|Coopshell|WikiprojectBannerShell|WikiProject Shell|' +
		'Scope shell|Project shell|WikiProject shell|WikiProject banner|Wpbannershell|Multiple wikiprojects|' +
		'Wikiproject banner holder|Project banner holder|WikiProject banner shell/test1|Article assessment|' +
		'WikiProject bannershell'
	).split( '|' ).map( normalizeTemplateName );

	function extractTalkBanners( wikicode, state, onlyShells ) {
		const ranges = findTemplateRanges( wikicode );
		const parents = [];
		let result = '', offset = 0;
		ranges.forEach( ( range ) => {
			while ( parents.length && parents[ parents.length - 1 ] <= range.start ) {
				parents.pop();
			}
			const nested = parents.length > 0;
			parents.push( range.end );
			if ( range.start < offset ) {
				return;
			}
			const name = range.name.replace( /^(?:subst|safesubst)\s*:\s*(?:template\s*:\s*)?/, '' );
			const isShell = bannerShellNames.includes( name );
			const isAfc = name === 'wpafc/article';
			const isBanner = /^(?:wikiproject (?!banner)|football$|oka$)/i.test( name );
			if ( !isShell && !isAfc && ( onlyShells || !isBanner || nested ) ) {
				return;
			}
			const template = wikicode.slice( range.start, range.end );
			if ( isShell ) {
				const parts = splitTemplateParts( template.slice( 2, -2 ), '|' );
				let positional = 0;
				parts.slice( 1 ).forEach( ( part ) => {
					const fields = splitTemplateParts( part, '=' );
					const named = fields.length > 1 && fields[ 0 ].trim();
					const key = named ? normalizeTemplateName( fields[ 0 ] ) : String( ++positional );
					const value = named ? part.slice( fields[ 0 ].length + 1 ) : part;
					if ( key === '1' ) {
						const remaining = extractTalkBanners( value, state ).trim();
						if ( remaining ) {
							state.shellContents.push( remaining );
						}
					} else if ( ![ 'class', 'blp', 'listas' ].includes( key ) ) {
						const cleanedValue = extractTalkBanners( value, state, true );
						const param = named ? part.slice( 0, fields[ 0 ].length + 1 ).trim() + cleanedValue : key + '=' + cleanedValue.trim();
						if ( !state.shellParams.includes( param ) ) {
							state.shellParams.push( param );
						}
					}
				} );
			} else if ( isBanner && !isAfc ) {
				state.banners.push( '{{' + extractTalkBanners( template.slice( 2, -2 ), state, true ) + '}}' );
			}
			const lineStart = wikicode.lastIndexOf( '\n', range.start - 1 ) + 1;
			if ( lineStart >= offset && /^[ \t]*$/.test( wikicode.slice( lineStart, range.start ) ) &&
				/^\r?\n/.test( wikicode.slice( range.end ) ) ) {
				result += wikicode.slice( offset, lineStart );
				offset = range.end + ( wikicode.charAt( range.end ) === '\r' ? 2 : 1 );
			} else {
				result += wikicode.slice( offset, range.start );
				offset = range.end;
			}
		} );
		return result + wikicode.slice( offset );
	}

	$.extend( AFCH, {
		/**
		 * Add a signature to text if it does not already have one.
		 *
		 * @param {string} text
		 * @return {string}
		 */
		addSignature: function ( text ) {
			text = text.trim();
			if ( text.indexOf( '~~~~' ) === -1 ) {
				text += ' ~~~~';
			}
			return text;
		},

		/**
		 * Decodes percent-encoding and underscores in part of a wiki URL, for example "Caf%C3%A9_au_lait" -> "Café au lait".
		 *
		 * @param {string} encodedText
		 * @return {string} If the percent-encoding is invalid (for example, "100%"), only the underscores are decoded
		 */
		decodeUrlText: function ( encodedText ) {
			let text = encodedText;
			try {
				text = decodeURI( encodedText );
			} catch ( e ) {
				// Invalid percent-encoding. Use the text as is.
			}
			return text.replace( /_/g, ' ' );
		},

		/**
		 * Converts [[wikilink]] -> <a>, and HTML-escapes everything else, so that the result is safe to insert as HTML.
		 *
		 * @param {string} [wikicode] missing if, for example, a log comment has been revision deleted
		 * @return {string} HTML
		 */
		convertWikilinksToHTML: function ( wikicode ) {
			const wikilinkRegex = /\[\[(.*?)\s*(?:\|\s*(.*?))?\]\]/g;
			let html = '',
				lastIndex = 0,
				match;

			wikicode = wikicode || '';

			while ( ( match = wikilinkRegex.exec( wikicode ) ) !== null ) {
				html += mw.html.escape( wikicode.slice( lastIndex, match.index ) );
				html += AFCH.jQueryToHtml( AFCH.makeLinkElementToPage( match[ 1 ], match[ 2 ] ) );
				lastIndex = wikilinkRegex.lastIndex;
			}

			return html + mw.html.escape( wikicode.slice( lastIndex ) );
		},

		/**
		 * Remove empty section at the end of the draft. Empty sections at the end of drafts
		 * frequently happen because of how the "Resubmit" button on the "declined" template
		 * works. The empty section may have categories after it - keep them there.
		 *
		 * @param {string} wikicode
		 * @return {string} wikicode
		 */
		removeEmptySectionAtEnd: function ( wikicode ) {
			// Hard to write a regex that doesn't catastrophic backtrack while still saving multiple categories and multiple blank lines. So we'll do this the old-fashioned way...

			// Divide wikitext into lines
			let lines = wikicode.split( '\n' );

			// Buffers
			const linesToKeep = [];
			let i;

			// Crawl the list of lines backward (bottom up)
			let count = lines.length;
			for ( i = count - 1; i >= 0; i-- ) {
				const line = lines[ i ];
				const isWhitespace = line.match( /^\s*$/ );
				const isCategory = line.match( /^\s*\[\[:?Category:/i );
				const isHeading = line.match( /^==[^=]+==$/i );

				if ( isWhitespace || isCategory ) {
					linesToKeep.push( line );
					continue;
				} else if ( isHeading ) {
					break;
				}

				// If it's something besides the three things above, such as text, then there's no blank headings to delete. Return unaltered wikitext. We're done.
				return wikicode;
			}

			// Delete the lines we checked from the array of lines. We'll be replacing these with new lines in a moment.
			lines = lines.slice( 0, i );

			// Add the categories and blank lines back
			// Need to iterate backward, same as the loop above
			count = linesToKeep.length;
			for ( let j = count - 1; j >= 0; j-- ) {
				const lineToKeep = linesToKeep[ j ];
				lines.push( lineToKeep );
			}

			wikicode = lines.join( '\n' );

			// The old algorithm had some quirks related to adding and removing \n. Mimic the old algorithm for now, so that unit tests pass and users don't have to get used to new behavior.
			if ( wikicode.match( /\n\n$/ ) ) {
				wikicode = wikicode.slice( 0, -1 );
			}
			wikicode = wikicode.replace( /\n(\n\n\[\[:?Category:)/i, '$1' );

			return wikicode;
		},

		/**
		 * @param {string} wikicode Wikitext of the draft talk page
		 * @param {string} newAssessment Value of "Article assessment" dropdown list, or "" if blank
		 * @param {number} revId Revision ID of the draft that is being accepted
		 * @param {boolean} isBiography Value of the "Is the article a biography?" check box
		 * @param {Array} wikiProjectsToAddOrKeep Value of the "Add WikiPrjects" part of the form. The <input> is a chips interface called jquery.chosen. Note that if there are existing WikiProject banners on the page, the form will auto-add those to the "Add WikiProjects" part of the form when it first loads.
		 * @param {string} lifeStatus Value of "Is the subject alive?" dropdown list ("unknown", "living", "dead")
		 * @param {string} subjectName Value of the "Subject name (last, first)" text input, or "" if blank
		 * @param {Array} [removedWikiProjects] Template names explicitly removed from the form
		 * @return {Object} wikicode
		 */
		addTalkPageBanners: function ( wikicode, newAssessment, revId, isBiography, wikiProjectsToAddOrKeep, lifeStatus, subjectName, removedWikiProjects ) {
			if ( removedWikiProjects && removedWikiProjects.length ) {
				wikicode = AFCH.removeTemplates( wikicode, removedWikiProjects );
			}

			wikicode = AFCH.removeTemplates( wikicode, [
				'WPAFC/article', 'subst:WPAFC/article', 'safesubst:WPAFC/article',
				'subst:Template:WPAFC/article', 'safesubst:Template:WPAFC/article'
			] );

			// delete |class={{{class}}} throughout the page. this is a bit too broad, but is easier than rewriting the below regexes to deal with nested templates
			wikicode = wikicode.replace( /\s*\|\s*class\s*=\s*\{\{\{class\}\}\}/i, '' );

			const state = { banners: [], shellContents: [], shellParams: [] };
			wikicode = extractTalkBanners( wikicode, state );
			let banners = state.banners;

			// trim. makes unit tests more stable
			wikicode = wikicode.trim();

			// Add AFC banner to array.
			// Put at top for historical reasons. People are used to it being there.
			banners.unshift(
				'{{subst:WPAFC/article' +
				( revId ? ' |oldid=' + revId : '' ) +
				'}}'
			);

			// delete existing biography banner. when accepting, reviewer is forced to choose if it's a biography or not, so we'll add (or not add) our own biography banner later
			banners = banners.filter( ( value ) => !value.match( /^{{WikiProject Biography/i ) );

			// add biography banner to array. and add |blp= and |listas= to banner shell
			let bannerShellExtraParams = '';
			if ( isBiography ) {
				banners.push(
					'{{WikiProject Biography}}'
				);

				if ( lifeStatus === 'living' ) {
					bannerShellExtraParams += ' |blp=yes';
				} else if ( lifeStatus === 'dead' ) {
					bannerShellExtraParams += ' |blp=no';
				}

				if ( subjectName ) {
					bannerShellExtraParams += ' |listas=' + subjectName;
				}
			}

			// add disambiguation banner to array
			if ( newAssessment === 'Disambig' ) {
				banners.push( '{{WikiProject Disambiguation}}' );
			}

			// add banners selected in UI to array
			for ( const key in wikiProjectsToAddOrKeep ) {
				const name = normalizeTemplateName( wikiProjectsToAddOrKeep[ key ] )
					.replace( /^(?:(?:subst|safesubst)\s*:\s*)?(?:template\s*:\s*)?/, '' );
				if ( name !== 'wpafc/article' && !bannerShellNames.includes( name ) ) {
					banners.push( '{{' + wikiProjectsToAddOrKeep[ key ] + '}}' );
				}
			}

			// remove duplicate banners, case insensitive
			banners = AFCH.removeDuplicateBanners( banners );

			// delete |class= from banners in array
			banners = banners.map( ( value ) => value.replace( /\s*\|\s*class\s*=\s*[^|}]*([\n|}])/, '$1' ) );

			// The banner shell automatically detects several classes. If it's one of these auto detected classes, write |class= blank instead of writing the class.
			if ( [ 'Disambig', 'Template', 'Redirect', 'Portal', 'Project', 'NA' ].indexOf( newAssessment ) !== -1 ) {
				newAssessment = '';
			}

			// Convert array back to wikitext and append to top of talk page.
			// Always add a shell even if it's just wrapping one banner, for code simplification reasons.
			// Add |class= to shell.
			// Add |1=. Improves readability when lots of other parameters present.
			wikicode = '{{WikiProject banner shell' +
				( newAssessment ? ' |class=' + newAssessment : '' ) +
				bannerShellExtraParams +
				state.shellParams.map( ( part ) => ' |' + part ).join( '' ) +
				' |1=\n' +
				banners.concat( state.shellContents ).join( '\n' ) +
				'\n}}\n' +
				wikicode;

			// add an extra line break between the last template and the first heading
			wikicode = wikicode.replace( /}}\n==/, '}}\n\n==' );

			// trim. makes unit tests more stable
			wikicode = wikicode.trim();

			return wikicode;
		},

		/**
		 * Remove complete transclusions of the specified templates, including nested parameters.
		 * Ignores comments and nowiki, pre, source, syntaxhighlight and math tags.
		 * Removes the line break for standalone templates.
		 *
		 * @param {string} wikicode
		 * @param {Array} names
		 * @param {RegExp} [trailingRegex] Also remove this if it comes directly after a removed template. Must start with ^.
		 * @return {string}
		 */
		removeTemplates: function ( wikicode, names, trailingRegex ) {
			const removedNames = names.map( normalizeTemplateName );
			const ranges = findTemplateRanges( wikicode ).filter( ( range ) => removedNames.includes( range.name ) );
			let result = '', offset = 0;
			ranges.forEach( ( range ) => {
				if ( range.start < offset ) {
					return;
				}
				const trailingMatch = trailingRegex && wikicode.slice( range.end ).match( trailingRegex );
				if ( trailingMatch ) {
					range.end += trailingMatch[ 0 ].length;
				}
				const lineStart = wikicode.lastIndexOf( '\n', range.start - 1 ) + 1;
				if ( lineStart >= offset && /^[ \t]*$/.test( wikicode.slice( lineStart, range.start ) ) &&
					/^\r?\n/.test( wikicode.slice( range.end ) ) ) {
					range.start = lineStart;
					range.end += wikicode.charAt( range.end ) === '\r' ? 2 : 1;
				}
				result += wikicode.slice( offset, range.start );
				offset = range.end;
			} );
			return result + wikicode.slice( offset );
		},

		/**
		 * In an array of templates, remove duplicate templates, case insensitive.
		 *
		 * @param {Array} banners [ '{{WikiProject Australia}}', {{wikiproject australia}}', '{{WikiProject Australia|class=B}}' ]
		 * @return {Array} banners [ '{{WikiProject Australia}}' ]
		 */
		removeDuplicateBanners: function ( banners ) {
			const uniqueBanners = [];
			const bannerMap = {};
			banners.forEach( ( banner ) => {
				let bannerKey = banner.toLowerCase().match( /{{[^|}]+/ )[ 0 ];
				// get rid of whitespace at the end of the template name
				bannerKey = bannerKey.trim();
				if ( !bannerMap[ bannerKey ] ) {
					uniqueBanners.push( banner );
					bannerMap[ bannerKey ] = true;
				}
			} );
			return uniqueBanners;
		}
	} );
}() );
// </nowiki>
