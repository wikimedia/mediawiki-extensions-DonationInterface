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
 * @param {Object} urlParams The hpc, mrc, hpcCurrency and amountOptions URL params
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
