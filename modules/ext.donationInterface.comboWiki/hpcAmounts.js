// Preset amounts for donors whose highest (hpc) or most recent (mrc) previous contribution is in
// the URL, which emails add. Copied from adjustHPC() in the donate wiki's MediaWiki:DonationForm.js,
// which Fundraising keeps up to date from their amounts sheet, so changes there need copying here.
//
// Each set is a list of rows: [ the lowest previous contribution for the row, the 7 amounts ].
// Only the 'default' sets for now; the donate wiki also has named sets that hpcSet picks.

// The USD, EUR and GBP default sets differ only in their first row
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

const HPC_PRESET_AMOUNTS = {
	USD: {
		default: [ [ 0, [ 2.75, 5, 10, 20, 25, 35, 50 ] ], ...DEFAULT_ROWS_FROM_5 ]
	},
	EUR: {
		default: [ [ 0, [ 2.5, 5, 10, 20, 25, 35, 50 ] ], ...DEFAULT_ROWS_FROM_5 ]
	},
	GBP: {
		default: [ [ 0, [ 2, 5, 10, 20, 25, 35, 50 ] ], ...DEFAULT_ROWS_FROM_5 ]
	},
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

// Like the donate wiki, these currencies use the USD amounts
HPC_PRESET_AMOUNTS.AUD = HPC_PRESET_AMOUNTS.USD;
HPC_PRESET_AMOUNTS.CAD = HPC_PRESET_AMOUNTS.USD;
HPC_PRESET_AMOUNTS.NZD = HPC_PRESET_AMOUNTS.USD;

module.exports = HPC_PRESET_AMOUNTS;
