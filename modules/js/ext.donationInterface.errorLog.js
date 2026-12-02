( function ( $, mw ) {
	const apiAction = mw.config.get( 'ClientErrorLogAction', 'logPaymentsFormError' ),
		// Not set on Special:DonorPortal and Special:RecurUpgrade
		ignorePatterns = mw.config.get( 'wgDonationInterfaceClientErrorLogIgnorePatterns' ) || [],
		ignoreRegexes = ignorePatterns.map( ( pattern ) => new RegExp( pattern ) );

	/**
	 * Sends an error to the server log. Forms call this for errors they catch
	 * themselves, because window.onerror never sees those.
	 *
	 * @param {Object} details message, and optionally file, line, col and stack
	 */
	function logClientError( details ) {
		if ( ignoreRegexes.some( ( regex ) => regex.test( details.message ) ) ) {
			return;
		}
		$.ajax( {
			url: mw.util.wikiScript( 'api' ),
			data: Object.assign( { action: apiAction, userAgent: navigator.userAgent }, details ),
			dataType: 'json',
			type: 'POST'
		} );
	}

	window.onerror = function ( message, file, line, col, error ) {
		logClientError( {
			message: message,
			file: file,
			line: line,
			col: col,
			stack: error && error.stack ? error.stack : undefined
		} );
	};

	mw.donationInterface = mw.donationInterface || {};
	mw.donationInterface.logClientError = logClientError;
} )( jQuery, mediaWiki );
