// Preset amounts for donors whose highest (hpc) or most recent (mrc) previous contribution is in
// the URL, which emails add. Copied from adjustHPC() in the donate wiki's MediaWiki:DonationForm.js,
// which Fundraising keeps up to date from their amounts sheet, so changes there need copying here.
// @see adjustHPC() in https://donate.wikimedia.org/wiki/MediaWiki:DonationForm.js
//
// Each set is a list of rows: [ the lowest previous contribution for the row, the 7 amounts ].
// The 'default' set is used unless the hpcSet URL param names another set of the currency.

// The rows most sets of USD, EUR and GBP share, from a previous contribution of 5
const DEFAULT_ROWS_FROM_5 = [
	[ 5, [ 5, 10, 15, 20, 35, 50, 100 ] ],
	[ 10, [ 10, 15, 20, 25, 35, 50, 100 ] ],
	[ 15, [ 15, 20, 25, 35, 50, 75, 100 ] ],
	[ 20, [ 20, 25, 35, 50, 75, 100, 150 ] ],
	[ 25, [ 25, 30, 40, 50, 75, 100, 150 ] ],
	[ 35, [ 35, 50, 75, 100, 125, 150, 250 ] ],
	[ 50, [ 50, 75, 85, 100, 125, 150, 250 ] ],
	[ 75, [ 75, 100, 115, 125, 150, 200, 250 ] ],
	[ 100, [ 100, 125, 150, 175, 200, 250, 500 ] ],
	[ 125, [ 125, 150, 175, 200, 250, 300, 500 ] ],
	[ 150, [ 150, 175, 200, 225, 275, 500, 750 ] ],
	[ 175, [ 175, 200, 225, 250, 350, 500, 750 ] ],
	[ 200, [ 200, 225, 250, 275, 350, 500, 750 ] ],
	[ 225, [ 225, 250, 275, 300, 400, 500, 750 ] ],
	[ 250, [ 200, 300, 500, 750, 1000, 2500, 5000 ] ],
	[ 500, [ 500, 750, 1000, 2500, 5000, 7500, 10000 ] ],
	[ 1000, [ 1000, 2000, 3000, 4000, 5000, 7500, 10000 ] ],
	[ 3000, [ 3000, 4000, 5000, 6000, 7500, 10000, 12000 ] ]
];

/**
 * @param {number} lowestContribution
 * @return {Array[]} The shared rows from that previous contribution up
 */
function defaultRowsFrom( lowestContribution ) {
	return DEFAULT_ROWS_FROM_5.filter( ( [ rowContribution ] ) => rowContribution >= lowestContribution );
}

/**
 * The sets USD, EUR and GBP have in common, which differ only in some lowest amounts.
 *
 * @param {Object} lowest The first amount of the first row in some sets
 * @param {number} lowest.default For the default and FY2526_AvgGiftPlus sets
 * @param {number} lowest.minPlus For FY2526_MinPlus
 * @param {number} lowest.minPlus550 For FY2526_MinPlus5-50
 * @return {Object} The sets by name
 */
function sharedSets( lowest ) {
	const annualRow = [ 15, 20, 25, 35, 50, 75, 100 ];
	return {
		default: [ [ 0, [ lowest.default, 5, 10, 20, 25, 35, 50 ] ], ...defaultRowsFrom( 5 ) ],
		GRPlus: [ [ 0, [ 50, 75, 85, 100, 125, 150, 250 ] ], ...defaultRowsFrom( 75 ) ],
		FY2526_Annual: [
			[ 0, annualRow ],
			[ 5, annualRow ],
			[ 10, annualRow ],
			...defaultRowsFrom( 15 )
		],
		FY2526_MinPlus: [ [ 0, [ lowest.minPlus, 7, 10, 20, 25, 35, 50 ] ], ...defaultRowsFrom( 5 ) ],
		'FY2526_MinPlus5-50': [ [ 0, [ lowest.minPlus550, 7, 10, 20, 25, 35, 50 ] ], ...defaultRowsFrom( 5 ) ],
		FY2526_MinPlus6: [
			[ 0, [ 6, 10, 15, 20, 25, 35, 50 ] ],
			[ 5, [ 8, 12, 15, 20, 35, 50, 100 ] ],
			...defaultRowsFrom( 10 )
		],
		FY2526_AvgGiftPlus: [
			[ 0, [ lowest.default, 5, 10, 15, 20, 35, 50 ] ],
			[ 5, [ 5, 10, 20, 25, 35, 50, 100 ] ],
			[ 10, [ 10, 15, 20, 25, 35, 50, 100 ] ],
			[ 15, [ 15, 20, 35, 40, 50, 75, 100 ] ],
			[ 20, [ 20, 25, 35, 40, 50, 100, 150 ] ],
			[ 25, [ 25, 35, 50, 60, 75, 100, 150 ] ],
			...defaultRowsFrom( 35 )
		],
		'MinPlus5-75': [ [ 0, [ 5.75, 7, 10, 20, 25, 35, 50 ] ], ...defaultRowsFrom( 5 ) ],

		// Major Gifts and Direct Mail appeals, with the same amounts in each of these currencies
		MG_2024_500: [ [ 0, [ 500, 750, 1000, 1250, 1500, 1750, 2000 ] ] ],
		MG_2024_650: [ [ 0, [ 650, 750, 1000, 1250, 1500, 1750, 2000 ] ] ],
		DM_2526_15: [ [ 0, [ 15, 25, 35, 50, 100, 200, 250 ] ] ],
		DM_2526_250: [ [ 0, [ 250, 300, 500, 750, 1000, 2500, 5000 ] ] ],
		DM_2526_5000: [ [ 0, [ 5000, 7500, 10000, 12500, 15000, 17500, 20000 ] ] ],
		MG_2526_500_9999: [
			[ 0, [ 750, 850, 1000, 1250, 1500, 1750, 2000 ] ],
			[ 1000, [ 1500, 2000, 2500, 3000, 3750, 4500, 5000 ] ],
			[ 3000, [ 4000, 5000, 6000, 7000, 8000, 9000, 10000 ] ]
		],
		MG_2526_10K: [ [ 0, [ 5000, 7500, 10000, 12500, 15000, 17500, 20000 ] ] ],
		MG_2526_250_399: [ [ 0, [ 500, 750, 1000, 1250, 1500, 1750, 2000 ] ] ],
		MG_2526_400_499: [ [ 0, [ 650, 750, 1000, 1250, 1500, 1750, 2000 ] ] ],
		MG_2526_HNWI_250: [ [ 0, [ 250, 300, 500, 750, 1000, 2500, 5000 ] ] ],
		MG_2526_HNWI_350: [ [ 0, [ 350, 400, 500, 750, 1000, 2500, 5000 ] ] ],
		MG_2526_2500: [ [ 0, [ 2500, 3000, 5000, 7500, 10000, 15000, 25000 ] ] ],
		MG_1000: [ [ 0, [ 1000, 2000, 3000, 4000, 5000, 7500, 10000 ] ] ],
		DM_2627_15: [ [ 0, [ 15, 25, 35, 50, 100, 200, 250 ] ] ],
		DM_2627_250: [ [ 0, [ 250, 300, 500, 750, 1000, 2500, 5000 ] ] ],
		DM_2627_5000: [ [ 0, [ 5000, 7500, 10000, 12500, 15000, 17500, 20000 ] ] ]
	};
}

const USD_SETS = Object.assign( sharedSets( { default: 2.75, minPlus: 4.5, minPlus550: 5.5 } ), {
	MVP: [
		[ 0, [ 150, 250, 350, 500, 750, 1000, 1500 ] ],
		[ 250, [ 250, 450, 750, 1000, 1500, 2000, 5000 ] ],
		[ 350, [ 350, 600, 800, 1200, 1500, 2000, 5000 ] ],
		[ 450, [ 450, 750, 950, 1300, 1750, 2500, 5000 ] ],
		[ 550, [ 550, 850, 1000, 1500, 2000, 2500, 5000 ] ],
		[ 650, [ 650, 950, 1200, 1750, 2500, 5000, 10000 ] ],
		[ 750, [ 750, 1000, 1500, 2000, 3000, 5000, 10000 ] ],
		[ 850, [ 850, 1200, 1500, 2500, 5000, 7500, 10000 ] ],
		[ 950, [ 950, 1200, 1500, 2500, 5000, 7500, 10000 ] ],
		[ 1000, [ 1000, 2000, 3000, 4000, 5000, 7500, 10000 ] ],
		[ 3000, [ 3000, 4000, 5000, 6000, 7500, 10000, 12000 ] ]
	],
	// Direct Mail, fixed amounts
	directmail: [ [ 0, [ 25, 35, 50, 100, 150, 250, 300 ] ] ],
	directmail250: [ [ 0, [ 250, 300, 500, 750, 1000, 2500, 5000 ] ] ]
} );

const HPC_PRESET_AMOUNTS = {
	USD: USD_SETS,
	// Like the donate wiki, these use the USD amounts
	AUD: USD_SETS,
	CAD: USD_SETS,
	NZD: USD_SETS,
	EUR: sharedSets( { default: 2.5, minPlus: 4.5, minPlus550: 5.5 } ),
	GBP: sharedSets( { default: 2, minPlus: 4, minPlus550: 5 } ),
	JPY: {
		default: [
			[ 0, [ 500, 1000, 2000, 2500, 4000, 5000, 10000 ] ],
			[ 1000, [ 1000, 1500, 2500, 4000, 5000, 10000, 15000 ] ],
			[ 1500, [ 1500, 2000, 3000, 4000, 5000, 10000, 15000 ] ],
			[ 2000, [ 2000, 2500, 3500, 5000, 7500, 10000, 25000 ] ],
			[ 2500, [ 2500, 3500, 5000, 7500, 10000, 15000, 25000 ] ],
			[ 3000, [ 3000, 4000, 5000, 7500, 10000, 15000, 25000 ] ],
			[ 5000, [ 5000, 10000, 15000, 20000, 35000, 50000, 100000 ] ],
			[ 10000, [ 10000, 25000, 50000, 75000, 100000, 150000, 200000 ] ]
		]
	},
	SEK: {
		default: [
			[ 0, [ 30, 50, 100, 150, 200, 300, 500 ] ],
			[ 50, [ 50, 100, 150, 200, 300, 500, 750 ] ],
			[ 200, [ 200, 300, 500, 750, 1000, 1500, 2000 ] ]
		]
	}
};

module.exports = HPC_PRESET_AMOUNTS;
