const Vue = require( 'vue' ),
	App = require( './components/App.vue' ),
	$container = $( '<div>' ).attr( 'id', 'combo-wiki-app' ),
	$vue = $( '<div>' ).appendTo( $container );

$( '#mw-content-text' ).append( $container );

const vueApp = Vue.createMwApp( App );
const { getVariantComponents } = require( './variantHelper.js' );

// Cross the mw.config boundary once, here — components below never touch mw.config directly.
const comboWikiConfig = mw.config.get( 'comboWiki' ) || { params: {} };
const params = Object.assign( {}, comboWikiConfig.params, {
	pageLoadedAt: Date.now(),
	paymentMethods: comboWikiConfig.paymentMethods || [],
	wmfParams: comboWikiConfig.wmfParams || {},
	monthlyConvertReturn: comboWikiConfig.monthlyConvertReturn || false,
	assets_path: mw.config.get( 'assets_path' ),
	wgDonationInterfaceMajorGiftsEmail: mw.config.get( 'wgDonationInterfaceMajorGiftsEmail' ),
	wgDonationInterfaceProblemsEmail: mw.config.get( 'wgDonationInterfaceProblemsEmail' ),
	wgDonationInterfaceCountries: mw.config.get( 'wgDonationInterfaceCountries' ),
	wgDonationInterfaceCurrencyRates: mw.config.get( 'wgDonationInterfaceCurrencyRates' ),
	DonationInterfaceThankYouPage: mw.config.get( 'DonationInterfaceThankYouPage' ),
	wgForbiddenViewType: mw.config.get( 'wgForbiddenViewType' ),
	wmf_token: mw.config.get( 'wmf_token' ),
	wmf_tokens: mw.config.get( 'wmf_tokens' ),
	wgUserLanguage: mw.config.get( 'wgUserLanguage' ) || 'en',
	adyenConfiguration: mw.config.get( 'adyenConfiguration' ),
	gravyConfiguration: mw.config.get( 'gravyConfiguration' ),
	braintreeConfiguration: mw.config.get( 'braintreeConfiguration' ),
	script_path: mw.config.get( 'script_path' ),
	DonationInterfaceOtherWaysURL: mw.config.get( 'DonationInterfaceOtherWaysURL' ),
	wgDonationInterfaceMonthlyConvertAmounts: mw.config.get( 'wgDonationInterfaceMonthlyConvertAmounts' ),
	wgDonationInterfaceAmountRules: mw.config.get( 'wgDonationInterfaceAmountRules' ),
	DonationInterfaceNoDecimalCurrencies: mw.config.get( 'DonationInterfaceNoDecimalCurrencies' ),
	DonationInterfaceFormFields: mw.config.get( 'DonationInterfaceFormFields' ),
	DonateValidationRules: mw.config.get( 'DonateValidationRules' ) || { shared: {}, method: {} },
	DonationInterfaceStateProvinceOptions: mw.config.get( 'DonationInterfaceStateProvinceOptions' ) || []
}, comboWikiConfig );

vueApp.provide( 'params', params );

require( './api.js' ).init( params );

// Only set when DonationInterfaceLogClientErrors is enabled
const clientErrorIgnorePatterns = mw.config.get( 'wgDonationInterfaceClientErrorLogIgnorePatterns' );
if ( clientErrorIgnorePatterns ) {
	require( './errorLogger.js' ).install( clientErrorIgnorePatterns );
}

// Provide variant components, each one's module loads lazily on first render
vueApp.provide( 'variantComponents', getVariantComponents( comboWikiConfig.variant ) );

// Use this to prevent vue 3 default space trim.
vueApp.config.compilerOptions.whitespace = 'preserve';

// When the browser restores this page from the back/forward cache (bfcache),
// scripts don't re-execute, so the Vue app keeps whatever state it was in.
// If this was a forbidden page, reload so the server can serve it correctly
// rather than risking the payment form appearing on a country that's blocked.
if ( params.wgForbiddenViewType ) {
	window.addEventListener( 'pageshow', ( event ) => {
		if ( event.persisted ) {
			window.location.reload();
		}
	} );
}

vueApp.mount( $vue.get( 0 ) );
