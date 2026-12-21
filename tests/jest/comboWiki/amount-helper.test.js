/* global describe it expect jest */

jest.mock( '../../../modules/ext.donationInterface.comboWiki/api.js', () => ( {
	logClientError: jest.fn()
} ) );

const { logClientError } = require( '../../../modules/ext.donationInterface.comboWiki/api.js' );
const { getPresetAmounts } = require( '../../../modules/ext.donationInterface.comboWiki/amountHelper.js' );

const DEFAULT_USD_PRESETS = [ 2.75, 5, 10, 20, 30, 50, 100 ];

const PARAMS = {
	currency: 'USD',
	wgDonationInterfaceAmountRules: { currency: 'USD', min: 1, max: 12000 },
	wgDonationInterfaceCurrencyRates: { USD: 1, JPY: 154 },
	DonationInterfaceNoDecimalCurrencies: [ 'JPY' ]
};

/**
 * @param {string} amountOptions As in the URL
 * @param {string} [currency]
 * @return {number[]}
 */
const presetsFor = ( amountOptions, currency = 'USD' ) => getPresetAmounts(
	currency,
	Object.assign( {}, PARAMS, { currency, amountOptions } )
);

describe( 'getPresetAmounts with amountOptions', () => {
	it( 'offers the 7 amounts in the order the URL gives them', () => {
		expect( presetsFor( '250,2.75,15,25,50,100,500' ) ).toEqual( [ 250, 2.75, 15, 25, 50, 100, 500 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the default presets without amountOptions, and logs nothing', () => {
		expect( presetsFor( undefined ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( presetsFor( null ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( presetsFor( '' ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'ignores spaces around the amounts', () => {
		expect( presetsFor( ' 5, 10 ,20,30 , 50,100, 200 ' ) ).toEqual( [ 5, 10, 20, 30, 50, 100, 200 ] );
	} );

	it( 'rounds to amounts the currency can be charged in', () => {
		// 1.005 * 100 is 100.49999999999999 in floating point, which mustn't round down
		expect( presetsFor( '1.005,2.755,10.5,20,30,50,100' ) ).toEqual( [ 1.01, 2.76, 10.5, 20, 30, 50, 100 ] );
		expect( presetsFor( '500.4,1000.6,2000,3000,5000,10000,20000', 'JPY' ) )
			.toEqual( [ 500, 1001, 2000, 3000, 5000, 10000, 20000 ] );
	} );

	it.each( [
		[ 'fewer than 7 amounts', '5,10,20', 'expected 7 amounts' ],
		[ 'more than 7 amounts', '1,2,3,4,5,6,7,8', 'expected 7 amounts' ],
		[ 'an amount that is not a number', '5,abc,10,20,30,50,100', 'Amount invalid' ],
		[ 'a number with letters', '5,10x,10,20,30,50,100', 'Amount invalid' ],
		[ 'an empty amount', '5,,10,20,30,50,100', 'Amount too small' ],
		[ 'a negative amount', '-5,10,15,20,30,50,100', 'Amount too small' ],
		[ 'an amount below the minimum', '0.5,10,15,20,30,50,100', 'Amount too small' ],
		[ 'an amount above the maximum', '5,10,15,20,30,50,13000', 'Amount too big' ],
		[ 'a repeated amount', '5,10,5.00,20,30,50,100', 'No duplicate amounts' ]
	] )( 'offers the default presets for %s, and logs why', ( name, amountOptions, reason ) => {
		expect( presetsFor( amountOptions ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( logClientError ).toHaveBeenCalledTimes( 1 );
		expect( logClientError ).toHaveBeenCalledWith( expect.objectContaining( {
			message: expect.stringContaining( reason )
		} ) );
	} );

	it( 'converts the amount limits into the currency', () => {
		// The minimum is 1 USD, which is 154 JPY, so 100 JPY makes the whole set invalid
		expect( presetsFor( '100,500,1000,2000,3000,5000,10000', 'JPY' ) )
			.not.toContain( 100 );
		expect( logClientError ).toHaveBeenCalledWith( expect.objectContaining( {
			message: expect.stringContaining( 'Amount too small' )
		} ) );
	} );
} );

/**
 * @param {Object} urlParams The hpc, mrc, hpcCurrency, hpcSet, amountOptions and minPlus URL params
 * @param {string} [currency]
 * @return {number[]}
 */
const hpcPresetsFor = ( urlParams, currency = 'USD' ) => getPresetAmounts(
	currency,
	Object.assign( {}, PARAMS, { currency }, urlParams )
);

describe( 'getPresetAmounts with hpc and mrc', () => {
	it( 'offers the row the previous contribution reaches', () => {
		// The example in T435682
		expect( hpcPresetsFor( { hpc: '10' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		expect( hpcPresetsFor( { hpc: '12.50' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		expect( hpcPresetsFor( { hpc: '0' } ) ).toEqual( [ 2.75, 5, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpc: '5000' } ) ).toEqual( [ 3000, 4000, 5000, 6000, 7500, 10000, 12000 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'reads hpc like parseFloat, as the donate wiki does', () => {
		expect( hpcPresetsFor( { hpc: '20abc' } ) ).toEqual( [ 20, 25, 35, 50, 75, 100, 150 ] );
	} );

	it( 'uses mrc when there is no hpc, or hpc is not a number', () => {
		expect( hpcPresetsFor( { mrc: '20' } ) ).toEqual( [ 20, 25, 35, 50, 75, 100, 150 ] );
		expect( hpcPresetsFor( { hpc: 'abc', mrc: '20' } ) ).toEqual( [ 20, 25, 35, 50, 75, 100, 150 ] );
		expect( hpcPresetsFor( { hpc: '10', mrc: '20' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the rows of the donation currency', () => {
		expect( hpcPresetsFor( { hpc: '0' }, 'EUR' ) ).toEqual( [ 2.5, 5, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpc: '0' }, 'GBP' ) ).toEqual( [ 2, 5, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpc: '1200' }, 'JPY' ) ).toEqual( [ 1000, 1500, 2500, 4000, 5000, 10000, 15000 ] );
		expect( hpcPresetsFor( { hpc: '60' }, 'SEK' ) ).toEqual( [ 50, 100, 150, 200, 300, 500, 750 ] );
		// CAD uses the USD rows
		expect( hpcPresetsFor( { hpc: '10' }, 'CAD' ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
	} );

	it( 'offers the hpc row when hpcCurrency is the donation currency', () => {
		expect( hpcPresetsFor( { hpc: '10', hpcCurrency: 'USD' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
	} );

	it( 'offers the default presets, and logs nothing, when hpcCurrency is another currency', () => {
		expect( hpcPresetsFor( { hpc: '10', hpcCurrency: 'EUR' } ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the default presets, and logs nothing, for a currency without rows', () => {
		expect( hpcPresetsFor( { hpc: '10' }, 'BRL' ) ).toEqual( hpcPresetsFor( {}, 'BRL' ) );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it.each( [
		[ 'hpc is not a number', { hpc: 'abc' }, 'hpc and mrc are not numbers' ],
		[ 'mrc is not a number', { mrc: 'abc' }, 'hpc and mrc are not numbers' ],
		[ 'hpc is below the lowest row', { hpc: '-5' }, 'is below the lowest row' ]
	] )( 'offers the default presets when %s, and logs why', ( name, urlParams, reason ) => {
		expect( hpcPresetsFor( urlParams ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( logClientError ).toHaveBeenCalledTimes( 1 );
		expect( logClientError ).toHaveBeenCalledWith( expect.objectContaining( {
			message: expect.stringContaining( reason )
		} ) );
	} );

	it( 'prefers valid amountOptions over hpc', () => {
		expect( hpcPresetsFor( { hpc: '10', amountOptions: '3,15,25,50,100,250,500' } ) )
			.toEqual( [ 3, 15, 25, 50, 100, 250, 500 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the hpc row when amountOptions is invalid, and logs only amountOptions', () => {
		expect( hpcPresetsFor( { hpc: '10', amountOptions: '5,10,20' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		expect( logClientError ).toHaveBeenCalledTimes( 1 );
		expect( logClientError ).toHaveBeenCalledWith( expect.objectContaining( {
			message: expect.stringContaining( 'Trying hpc or the default presets' )
		} ) );
	} );
} );

describe( 'getPresetAmounts with hpcSet', () => {
	it( 'offers the row of the named set the previous contribution reaches', () => {
		// The example in T435682, where the default set gives 10, 15, 20, 25, 35, 50, 100
		expect( hpcPresetsFor( { hpc: '10', hpcSet: 'FY2526_Annual' } ) ).toEqual( [ 15, 20, 25, 35, 50, 75, 100 ] );
		expect( hpcPresetsFor( { hpc: '300', hpcSet: 'MVP' } ) ).toEqual( [ 250, 450, 750, 1000, 1500, 2000, 5000 ] );
		expect( hpcPresetsFor( { mrc: '1500', hpcSet: 'MG_2526_500_9999' } ) )
			.toEqual( [ 1500, 2000, 2500, 3000, 3750, 4500, 5000 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the first row of the set without hpc or mrc, for the Major Gifts appeals', () => {
		expect( hpcPresetsFor( { hpcSet: 'MG_1000' } ) ).toEqual( [ 1000, 2000, 3000, 4000, 5000, 7500, 10000 ] );
		expect( hpcPresetsFor( { hpcSet: 'FY2526_MinPlus' } ) ).toEqual( [ 4.5, 7, 10, 20, 25, 35, 50 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the sets of the donation currency', () => {
		expect( hpcPresetsFor( { hpcSet: 'FY2526_MinPlus' }, 'GBP' ) ).toEqual( [ 4, 7, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpcSet: 'FY2526_AvgGiftPlus' }, 'EUR' ) ).toEqual( [ 2.5, 5, 10, 15, 20, 35, 50 ] );
		expect( hpcPresetsFor( { hpcSet: 'MG_2526_10K' }, 'GBP' ) )
			.toEqual( [ 5000, 7500, 10000, 12500, 15000, 17500, 20000 ] );
		// CAD uses the USD sets, MVP being only in USD
		expect( hpcPresetsFor( { hpc: '300', hpcSet: 'MVP' }, 'CAD' ) ).toEqual( [ 250, 450, 750, 1000, 1500, 2000, 5000 ] );
	} );

	it( 'offers the default set, and logs nothing, for a currency with only the default set', () => {
		expect( hpcPresetsFor( { hpc: '1200', hpcSet: 'FY2526_Annual' }, 'JPY' ) )
			.toEqual( [ 1000, 1500, 2500, 4000, 5000, 10000, 15000 ] );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'offers the default set for a set the currency does not have, and logs it', () => {
		expect( hpcPresetsFor( { hpc: '10', hpcSet: 'FY2526_Typo' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		// MVP is only in USD
		expect( hpcPresetsFor( { hpc: '10', hpcSet: 'MVP' }, 'EUR' ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		expect( logClientError ).toHaveBeenCalledTimes( 2 );
		expect( logClientError ).toHaveBeenCalledWith( expect.objectContaining( {
			message: expect.stringContaining( "Unknown hpcSet 'FY2526_Typo' for USD" )
		} ) );
	} );

	it( 'does not read set names from the prototype', () => {
		expect( hpcPresetsFor( { hpc: '10', hpcSet: 'constructor' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
	} );

	it( 'offers the default presets, and logs nothing, when hpcCurrency is another currency', () => {
		expect( hpcPresetsFor( { hpcSet: 'MG_1000', hpcCurrency: 'EUR' } ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'logs nothing for an unknown set when hpcCurrency is another currency', () => {
		expect( hpcPresetsFor( { hpcSet: 'FY2526_Typo', hpcCurrency: 'EUR' } ) ).toEqual( DEFAULT_USD_PRESETS );
		expect( logClientError ).not.toHaveBeenCalled();
	} );

	it( 'prefers valid amountOptions over hpcSet', () => {
		expect( hpcPresetsFor( { hpcSet: 'MG_1000', amountOptions: '3,15,25,50,100,250,500' } ) )
			.toEqual( [ 3, 15, 25, 50, 100, 250, 500 ] );
	} );
} );
describe( 'getPresetAmounts with minPlus', () => {
	it( 'raises the lowest default presets', () => {
		// The example in T435682, country=US&minPlus=1
		expect( hpcPresetsFor( { minPlus: '1' } ) ).toEqual( [ 4.5, 7, 10, 20, 30, 50, 100 ] );
		expect( hpcPresetsFor( { minPlus: 'true' } ) ).toEqual( [ 4.5, 7, 10, 20, 30, 50, 100 ] );
	} );

	it.each( [ '0', 'false', 'yes', '' ] )( 'does nothing for minPlus=%s', ( minPlus ) => {
		expect( hpcPresetsFor( { minPlus } ) ).toEqual( DEFAULT_USD_PRESETS );
	} );

	it( 'raises the lowest amounts hpc or hpcSet picked, when they are the usual lowest ones', () => {
		expect( hpcPresetsFor( { hpc: '0', minPlus: '1' } ) ).toEqual( [ 4.5, 7, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpc: '0', minPlus: '1' }, 'GBP' ) ).toEqual( [ 4, 7, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpc: '0', minPlus: '1' }, 'EUR' ) ).toEqual( [ 4.5, 7, 10, 20, 25, 35, 50 ] );
		// CAD uses the USD lookup
		expect( hpcPresetsFor( { hpc: '0', minPlus: '1' }, 'CAD' ) ).toEqual( [ 4.5, 7, 10, 20, 25, 35, 50 ] );
		expect( hpcPresetsFor( { hpc: '0', minPlus: '1' }, 'JPY' ) )
			.toEqual( [ 1000, 2000, 3000, 4000, 5000, 10000, 15000 ] );
		expect( hpcPresetsFor( { hpcSet: 'FY2526_AvgGiftPlus', minPlus: '1' } ) ).toEqual( [ 4.5, 7, 10, 15, 20, 35, 50 ] );
	} );

	it( 'keeps the amounts a higher hpc or a set picked', () => {
		expect( hpcPresetsFor( { hpc: '10', minPlus: '1' } ) ).toEqual( [ 10, 15, 20, 25, 35, 50, 100 ] );
		expect( hpcPresetsFor( { hpcSet: 'MG_1000', minPlus: '1' } ) ).toEqual( [ 1000, 2000, 3000, 4000, 5000, 7500, 10000 ] );
		expect( hpcPresetsFor( { hpcSet: 'FY2526_MinPlus', minPlus: '1' } ) ).toEqual( [ 4.5, 7, 10, 20, 25, 35, 50 ] );
	} );

	it( 'does not change the rows other links use', () => {
		hpcPresetsFor( { hpc: '0', minPlus: '1' } );
		expect( hpcPresetsFor( { hpc: '0' } ) ).toEqual( [ 2.75, 5, 10, 20, 25, 35, 50 ] );
	} );

	it( 'keeps the amounts of a currency without a lookup', () => {
		expect( hpcPresetsFor( { minPlus: '1' }, 'BRL' ) ).toEqual( hpcPresetsFor( {}, 'BRL' ) );
	} );

	it( 'keeps valid amountOptions as the banner sent them', () => {
		expect( hpcPresetsFor( { minPlus: '1', amountOptions: '2.75,5,10,20,30,50,100' } ) )
			.toEqual( [ 2.75, 5, 10, 20, 30, 50, 100 ] );
	} );

	it( 'raises the default presets when amountOptions is invalid', () => {
		expect( hpcPresetsFor( { minPlus: '1', amountOptions: '5,10,20' } ) ).toEqual( [ 4.5, 7, 10, 20, 30, 50, 100 ] );
	} );
} );
