// Higher lowest preset amounts for the minPlus=1 (or minPlus=true) URL param, which banners add.
// Copied from adjustMinAmounts() in https://donate.wikimedia.org/wiki/MediaWiki:DonationForm.js,
// which Fundraising keeps up to date from their amounts sheet, so changes there need copying here.
//
// For each currency, amountN swaps the Nth preset amount from 'from' to 'to', but only when that
// button offers 'from', so the amounts that hpc or hpcSet picked aren't swapped.
const MIN_PLUS_LOOKUP = {
	// US - Canada - UK - EUR - Australia - New Zealand
	// https://docs.google.com/spreadsheets/d/1oJGy5ZxBL0HYl5pwbEORkl_VXy3SEjmT7ZOVYQdBsXQ/edit?gid=1360915542#gid=1360915542
	USD: {
		amount1: { from: 2.75, to: 4.50 },
		amount2: { from: 5, to: 7 }
	},
	GBP: {
		amount1: { from: 2, to: 4 },
		amount2: { from: 5, to: 7 }
	},
	EUR: {
		amount1: { from: 2.50, to: 4.50 },
		amount2: { from: 5, to: 7 }
	},

	// English Bundle
	// https://docs.google.com/spreadsheets/d/1oJGy5ZxBL0HYl5pwbEORkl_VXy3SEjmT7ZOVYQdBsXQ/edit?gid=891721479#gid=891721479
	HUF: {
		amount1: { from: 500, to: 750 }
	},
	MYR: {
		amount1: { from: 10, to: 20 },
		amount2: { from: 30, to: 40 }
	},
	RON: {
		amount1: { from: 10, to: 30 }
	},

	// Other
	// https://docs.google.com/spreadsheets/d/1oJGy5ZxBL0HYl5pwbEORkl_VXy3SEjmT7ZOVYQdBsXQ/edit?gid=1865233115#gid=1865233115
	CZK: {
		amount1: { from: 50, to: 100 },
		amount2: { from: 100, to: 150 }
	},
	DKK: {
		amount1: { from: 20, to: 40 },
		amount2: { from: 75, to: 80 }
	},
	JPY: {
		amount1: { from: 500, to: 1000 },
		amount2: { from: 1000, to: 2000 },
		amount3: { from: 2000, to: 3000 },
		amount4: { from: 2500, to: 4000 },
		amount5: { from: 4000, to: 5000 },
		amount6: { from: 5000, to: 10000 },
		amount7: { from: 10000, to: 15000 }
	},
	ZAR: {
		amount1: { from: 30, to: 50 },
		amount2: { from: 50, to: 75 }
	},
	NOK: {
		amount1: { from: 30, to: 50 }
	},
	SEK: {
		amount1: { from: 30, to: 50 },
		amount2: { from: 50, to: 70 }
	},
	ILS: {
		amount1: { from: 10, to: 20 }
	},
	PLN: {
		amount1: { from: 10, to: 20 },
		amount2: { from: 20, to: 30 }
	},
	CHF: {
		amount1: { from: 20, to: 30 }
	},
	THB: {
		amount1: { from: 100, to: 150 },
		amount2: { from: 200, to: 250 }
	}
};
// CAD, AUD, NZD = USD amounts
MIN_PLUS_LOOKUP.CAD = MIN_PLUS_LOOKUP.USD;
MIN_PLUS_LOOKUP.AUD = MIN_PLUS_LOOKUP.USD;
MIN_PLUS_LOOKUP.NZD = MIN_PLUS_LOOKUP.USD;

module.exports = MIN_PLUS_LOOKUP;
