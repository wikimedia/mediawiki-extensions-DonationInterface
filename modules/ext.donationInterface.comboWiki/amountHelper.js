// Fee calculation ported from calculateFee() in the donate wiki's MediaWiki:DonationForm.js,
// so both forms suggest the same amount. Minimums are about 0.35 USD in each currency.
const { logClientError } = require( './api.js' );

const HPC_PRESET_AMOUNTS = require( './hpcAmounts.js' );
const MIN_PLUS_LOOKUP = require( './minPlusAmounts.js' );

const FEE_MULTIPLIER = 0.04;
const DEFAULT_FEE_MINIMUM = 0.35;
const FEE_MINIMUMS = {
	DKK: 2,
	HUF: 100,
	ILS: 1.2,
	INR: 4,
	JPY: 35,
	KHR: 1000,
	MYR: 1,
	NOK: 3,
	PLN: 1.35,
	CZK: 7.5,
	RON: 1.5,
	SEK: 3,
	UAH: 10,
	ZAR: 5,
	BRL: 2,
	ARS: 415,
	CLP: 325,
	COP: 1450,
	MXN: 6.75,
	PEN: 1.28,
	UYU: 14.5
};
const BASE_USD_PRESETS = [ 2.75, 5, 10, 20, 30, 50, 100 ];
// Banners and emails send exactly 7 amounts in 'amountOptions', one per button
const PRESET_AMOUNTS_COUNT = 7;

/**
 * @param {number|string|null} amount The donation amount, which may be typed into the other amount field
 * @param {string} currency
 * @param {Object} params The page params, for the currencies without cents
 * @return {number|null} The fee to suggest, or null until there is an amount
 */
function getSuggestedFee( amount, currency, params ) {
	const numericAmount = Number( amount );
	if ( !( numericAmount > 0 ) ) {
		return null;
	}

	const minimum = FEE_MINIMUMS[ currency ] || DEFAULT_FEE_MINIMUM;
	const fee = Math.max( numericAmount * FEE_MULTIPLIER, minimum );
	// Currencies with no minor unit, from SmashPig's CurrencyRoundingHelper.
	const noDecimalCurrencies = params.DonationInterfaceNoDecimalCurrencies || [];
	if ( noDecimalCurrencies.includes( currency ) ) {
		return Math.round( fee );
	}
	return Math.round( fee * 100 ) / 100;
}

/**
 * Converts an amount from the rule's currency into the donation currency, unrounded,
 * like Amount.php and the mustache forms' validate_input.js.
 *
 * @param {number} value An amount in the rule's currency
 * @param {Object} rules The amount rules, with the currency of their min and max
 * @param {string} currency The donation currency
 * @param {Object} params The page params, for the currency rates
 * @return {number}
 */
function convertRuleAmount( value, rules, currency, params ) {
	const rates = params.wgDonationInterfaceCurrencyRates || {};
	if ( currency === rules.currency || !rates[ currency ] ) {
		return value;
	}
	return ( value / rates[ rules.currency ] ) * rates[ currency ];
}

/**
 * The minimum the server accepts, unrounded, so 1 USD is 0.8677 EUR and 0.87 EUR passes.
 *
 * @param {string} currency
 * @param {Object} params The page params, for the amount rules and currency rates
 * @return {number} The minimum donation in the currency, or 0 when there is no rule
 */
function getMinAmount( currency, params ) {
	const rules = params.wgDonationInterfaceAmountRules;
	if ( !rules || !rules.min ) {
		return 0;
	}
	return convertRuleAmount( rules.min, rules, currency, params );
}

/**
 * @param {string} currency
 * @param {Object} params The page params, for the amount rules and currency rates
 * @return {number} The maximum donation in the currency, unrounded
 */
function getMaxAmount( currency, params ) {
	const rules = params.wgDonationInterfaceAmountRules;
	if ( !rules || !rules.max ) {
		return Infinity;
	}
	return convertRuleAmount( rules.max, rules, currency, params );
}

/**
 * Rounds a limit to an amount the donor can type in the currency: the minimum up and the
 * maximum down, so the rounded limits pass the same checks as the unrounded ones.
 *
 * @param {number} amount
 * @param {string} currency
 * @param {Object} params The page params, for the currencies without cents
 * @param {Function} roundingFunction Math.ceil for a minimum, Math.floor for a maximum
 * @return {number|undefined} undefined for no limit, so the input gets no attribute
 */
function roundLimitToCurrency( amount, currency, params, roundingFunction ) {
	if ( !isFinite( amount ) ) {
		return undefined;
	}
	const noDecimalCurrencies = params.DonationInterfaceNoDecimalCurrencies || [];
	const factor = noDecimalCurrencies.includes( currency ) ? 1 : 100;
	// toFixed first, so 0.29 * 100 = 28.999999999999996 isn't floored to 0.28
	return roundingFunction( Number( ( amount * factor ).toFixed( 6 ) ) ) / factor;
}

/**
 * Cuts off the decimals the currency doesn't have from an amount typed into the other
 * amount field, so 1.339 is 1.33 and 500.9 JPY is 500. The server never gets more decimals
 * than it charges, and drops them the same way in currencies without cents, see Amount::round.
 * An amount that already fits is returned as typed, so 1.2 isn't changed to 1.20.
 *
 * @param {string} value What the donor typed
 * @param {string} currency
 * @param {Object} params The page params, for the currencies without cents
 * @return {string}
 */
function limitTypedDecimals( value, currency, params ) {
	const noDecimalCurrencies = params.DonationInterfaceNoDecimalCurrencies || [];
	const decimals = noDecimalCurrencies.includes( currency ) ? 0 : 2;
	const fraction = String( value ).split( '.' )[ 1 ] || '';
	const amount = Number( value );
	if ( fraction.length <= decimals || !isFinite( amount ) ) {
		return value;
	}
	return roundLimitToCurrency( amount, currency, params, Math.floor ).toFixed( decimals );
}

/**
 * Like the donate wiki, the fee isn't offered when it would push the donation over the maximum.
 *
 * @param {number|string|null} amount
 * @param {string} currency
 * @param {Object} params
 * @return {boolean}
 */
function canCoverFee( amount, currency, params ) {
	const fee = getSuggestedFee( amount, currency, params );
	return !!fee && Number( amount ) + fee <= getMaxAmount( currency, params );
}

/**
 * @param {Object} donation With amount, currency and payFee
 * @param {Object} params
 * @return {number} The fee to charge: 0 unless the donor opted in and the fee can be covered
 */
function getFeeAmount( donation, params ) {
	if ( !donation.payFee || !canCoverFee( donation.amount, donation.currency, params ) ) {
		return 0;
	}
	return getSuggestedFee( donation.amount, donation.currency, params );
}

function getLocale( language, country ) {
	const lang = ( language || 'en' ).split( '-' )[ 0 ];
	return `${ lang }-${ country }`;
}

function getFormattedAmount( amount, language, currency, country = 'US' ) {
	if ( !amount ) {
		return '';
	}

	try {
		return new Intl.NumberFormat( getLocale( language, country ), {
			style: 'currency',
			currency
		} ).format( amount );
	} catch ( e ) {
		return `${ currency }${ amount }`;
	}
}

/**
 * Formats an amount with the locale's separators but no currency symbol, for messages
 * that name the currency code themselves. A whole amount has no decimals (27,000), and
 * any other gets as many as the currency has (10,412.40).
 *
 * @param {number} amount
 * @param {string} language
 * @param {string} currency
 * @param {string} [country]
 * @return {string}
 */
function getFormattedNumber( amount, language, currency, country = 'US' ) {
	try {
		const locale = getLocale( language, country );
		const currencyDigits = new Intl.NumberFormat( locale, { style: 'currency', currency } )
			.resolvedOptions().maximumFractionDigits;
		const digits = Number.isInteger( Number( amount ) ) ? 0 : currencyDigits;
		return new Intl.NumberFormat( locale, {
			minimumFractionDigits: digits,
			maximumFractionDigits: digits
		} ).format( amount );
	} catch ( e ) {
		return String( amount );
	}
}

function getDefaultPresetAmounts( currency, rates ) {
	if ( !currency || currency === 'USD' || !rates[ currency ] ) {
		return BASE_USD_PRESETS;
	}

	const rate = rates[ currency ];

	return BASE_USD_PRESETS.map( ( usdAmount ) => {
		const converted = usdAmount * rate;
		// Ensure the converted amount meets or exceeds 1 USD equivalent in value
		const minAmount = rates[ currency ];

		if ( converted < minAmount ) {
			return Math.ceil( minAmount );
		}

		// Round clean values based on scale (e.g. round to nearest integer or 5)
		if ( converted > 100 ) {
			return Math.ceil( converted / 5 ) * 5;
		}
		return Math.ceil( converted );
	} );
}

/**
 * Reads the amountOptions URL parameter, such as amountOptions=2.75,15,25,50,100,250,500,
 * which banners and emails use so the form offers the amounts they showed. The amounts are in
 * the currency of the page, and their order is kept. It is all or nothing: one amount the form
 * would reject means the banner or email is wrong, so none of them are used.
 *
 * @param {string} amountOptions The comma-separated amounts from the URL
 * @param {string} currency
 * @param {Object} params The page params, for the amount rules, currency rates and currencies without cents
 * @return {number[]} Exactly 7 amounts
 * @throws {Error} Saying why the amounts can't be used
 */
function getPresetAmountOptions( amountOptions, currency, params ) {
	const options = String( amountOptions ).split( ',' ).map( ( option ) => option.trim() );
	if ( options.length !== PRESET_AMOUNTS_COUNT ) {
		throw new Error( `expected ${ PRESET_AMOUNTS_COUNT } amounts in amountOptions, got ${ options.length }` );
	}

	const minAmount = getMinAmount( currency, params );
	const maxAmount = getMaxAmount( currency, params );

	return options.map( ( option, index, all ) => {
		const amount = roundLimitToCurrency( Number( option ), currency, params, Math.round );

		if ( typeof amount === 'undefined' ) {
			throw new Error( `Amount invalid: '${ option }' isn't a valid ${ currency } amount` );
		}

		// amount <= 0 is added as extra guard in case minAmount is 0 if the config not set
		if ( amount < minAmount || amount <= 0 ) {
			throw new Error( `Amount too small: '${ option }' ${ currency } is lower than the allowed minimum '${ minAmount }'` );
		}
		if ( amount > maxAmount ) {
			throw new Error( `Amount too big: '${ option }' ${ currency } is greater than the allowed maximum '${ maxAmount }'` );
		}

		// The amount is the button's key, so it can only be offered once
		if ( all.slice( 0, index ).some( ( previous ) => Number( previous ) === Number( option ) ) ) {
			throw new Error( `No duplicate amounts: '${ option }' is repeated. ` );
		}
		return amount;
	} );
}

/**
 * The donor's highest previous contribution from the 'hpc' URL parameter, or else their most
 * recent one from 'mrc'. Like the donate wiki, parseFloat reads '25.00', and '25abc' too, as 25.
 *
 * @param {Object} params The page params, with 'hpc' and 'mrc' from the URL
 * @return {number|null} null when neither is a number
 */
function getPreviousContribution( params ) {
	const hpc = parseFloat( params.hpc );
	if ( !isNaN( hpc ) ) {
		return hpc;
	}
	const mrc = parseFloat( params.mrc );
	return isNaN( mrc ) ? null : mrc;
}

/**
 * Picks the preset amounts for a donor's previous contribution, which emails put in the URL,
 * like adjustHPC() and pickAmountArray() in the donate wiki's MediaWiki:DonationForm.js.
 * The hpcSet URL param picks a named set of rows, e.g. FY2526_Annual, or else the default set
 * is used. Like the donate wiki, hpcSet works without hpc or mrc too, for the Major Gifts
 * appeals, as if the previous contribution was 0.
 *
 * @param {string} currency The donation currency
 * @param {Object} params The URL page params with maybe 'hpc', 'mrc', 'hpcCurrency', 'hpcSet'
 * @return {number[]|null} null when the URL has no hpc, mrc or hpcSet, or when they can't pick
 *  amounts for this currency: hpcCurrency is another currency, or the currency has no rows
 * @throws {Error} Saying why hpc or mrc can't be used despite being set
 */
function getHpcPresetAmounts( currency, params ) {
	if ( !params.hpc && !params.mrc && !params.hpcSet ) {
		return null;
	}
	let previousContribution = getPreviousContribution( params );
	if ( previousContribution === null && !params.hpcSet ) {
		throw new Error( 'hpc and mrc are not numbers' );
	} else if ( previousContribution === null ) {
		// Like the donate wiki, hpcSet is used even without hpc, for the Major Gifts appeals
		previousContribution = 0;
	}
	// An amount in hpcCurrency can't pick the amounts for another currency, e.g. when the
	// donor is geolocated somewhere else than the email expected
	const isOtherCurrency = !!params.hpcCurrency && params.hpcCurrency !== currency;
	const sets = HPC_PRESET_AMOUNTS[ currency ];
	if ( isOtherCurrency || !sets ) {
		return null;
	}
	// Own properties only, unlike the donate wiki's 'in', so an hpcSet like 'constructor'
	// isn't taken for a set
	const rows = Object.prototype.hasOwnProperty.call( sets, params.hpcSet ) ?
		sets[ params.hpcSet ] :
		sets.default;

	// The last row the previous contribution reaches
	let amounts = null;
	for ( const [ lowestContribution, rowAmounts ] of rows ) {
		if ( lowestContribution > previousContribution ) {
			break;
		}
		amounts = rowAmounts;
	}
	if ( !amounts ) {
		throw new Error( `${ previousContribution } is below the lowest row` );
	}
	return amounts;
}

/**
 * Whether the hpcSet URL param names a set the currency doesn't have, though the currency has
 * named sets. The donate wiki then uses the default set without saying so, but a set name with
 * a typo in an email is worth logging. Currencies with only a default set, like JPY, use it for
 * any hpcSet, and hpc isn't used when hpcCurrency is another currency, so neither is logged.
 *
 * @param {string} currency
 * @param {Object} params The URL page params with maybe 'hpcSet' and 'hpcCurrency'
 * @return {boolean}
 */
function isUnknownHpcSet( currency, params ) {
	const sets = HPC_PRESET_AMOUNTS[ currency ];
	const isOtherCurrency = !!params.hpcCurrency && params.hpcCurrency !== currency;
	return !!params.hpcSet && !!sets && !isOtherCurrency && Object.keys( sets ).length > 1 &&
		!Object.prototype.hasOwnProperty.call( sets, params.hpcSet );
}

/**
 * Raises the lowest preset amounts for the minPlus=1 (or minPlus=true) URL param, like
 * adjustMinAmounts() in the donate wiki's MediaWiki:DonationForm.js. The Nth amount is swapped
 * only when it is the amount the lookup expects, so the amounts hpc or hpcSet picked are kept.
 *
 * @param {number[]} amounts The preset amounts
 * @param {string} currency
 * @param {Object} params The page params, with maybe 'minPlus' from the URL
 * @return {number[]} The amounts, swapped or not, as a new array
 */
function applyMinPlus( amounts, currency, params ) {
	const currencyEntry = MIN_PLUS_LOOKUP[ currency ];
	if ( ( params.minPlus !== '1' && params.minPlus !== 'true' ) || !currencyEntry ) {
		return amounts;
	}
	const swapped = amounts.slice();
	Object.keys( currencyEntry ).forEach( ( amount, index ) => {
		if ( currencyEntry[ amount ].from === swapped[ index ] ) {
			swapped[ index ] = currencyEntry[ amount ].to;
		}
	} );
	return swapped;
}

/**
 * The preset amounts to offer as buttons: the ones from amountOptions in the URL when all 7 are
 * valid, or else the ones the donor's previous contribution (hpc or mrc) and hpcSet pick, or else
 * the default presets (minPlus raises the lowest of the last two, but never the amountOptions).
 * URL params that are there but invalid are logged, so the banner or email can be fixed.
 * A new currency reloads the page without these URL params, see PaymentForm's onCountryChange.
 *
 * @param {string} currency The donation currency
 * @param {Object} params The page params, with 'amountOptions', 'hpc', 'mrc', 'hpcCurrency'
 * 'hpcSet' and 'minPlus' from the URL
 * @return {number[]}
 */
function getPresetAmounts( currency, params ) {
	if ( params.amountOptions ) {
		try {
			return getPresetAmountOptions( params.amountOptions, currency, params );
		} catch ( error ) {
			mw.log.warn( 'combowiki amountOptions not used.', error.message );
			logClientError( {
				// The value comes from the URL, so it is cut short in case it is long
				message: `Invalid amountOptions '${ String( params.amountOptions ).slice( 0, 200 ) }' ` +
					`for ${ currency }: ${ error.message }. Trying hpc or the default presets.`,
				file: 'amountHelper.js'
			} );
		}
	}

	if ( params.hpc || params.mrc || params.hpcSet ) {
		if ( isUnknownHpcSet( currency, params ) ) {
			mw.log.warn( 'combowiki hpcSet not found, using the default set.', params.hpcSet );
			logClientError( {
				// The value comes from the URL, so it is cut short in case it is long
				message: `Unknown hpcSet '${ String( params.hpcSet ).slice( 0, 50 ) }' for ${ currency }. ` +
					'Using the default set.',
				file: 'amountHelper.js'
			} );
		}
		try {
			const hpcAmounts = getHpcPresetAmounts( currency, params );
			if ( hpcAmounts ) {
				return applyMinPlus( hpcAmounts, currency, params );
			}
		} catch ( error ) {
			mw.log.warn( 'combowiki hpc not used.', error.message );
			logClientError( {
				// The values come from the URL, so they are cut short in case they are long
				message: `Invalid hpc '${ String( params.hpc ).slice( 0, 50 ) }', ` +
					`mrc '${ String( params.mrc ).slice( 0, 50 ) }' for ${ currency }: ` +
					`${ error.message }. Using the default presets.`,
				file: 'amountHelper.js'
			} );
		}
	}

	return applyMinPlus(
		getDefaultPresetAmounts( currency, params.wgDonationInterfaceCurrencyRates || {} ),
		currency,
		params
	);
}

module.exports = {
	getSuggestedFee,
	getMinAmount,
	getMaxAmount,
	roundLimitToCurrency,
	limitTypedDecimals,
	canCoverFee,
	getFeeAmount,
	getFormattedAmount,
	getFormattedNumber,
	getPresetAmounts
};
