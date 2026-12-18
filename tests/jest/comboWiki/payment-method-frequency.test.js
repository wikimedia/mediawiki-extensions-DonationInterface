/* global describe it expect jest */

const VueTestUtils = require( '@vue/test-utils' );
const PaymentMethodForm = require( '../../../modules/ext.donationInterface.comboWiki/components/PaymentMethodForm.vue' );

// What the server offers for the US: card, and ACH for recurring donations
const US_METHODS = [
	{ method: 'cc', gateway: 'gravy' },
	{ method: 'dd', submethod: 'ach', gateway: 'gravy' }
];

const DONATION = { frequency: 'month', amount: 5, currency: 'USD', country: 'US', paymentMethod: '' };

/**
 * @param {string} paymentMethod The method the donor has open
 * @param {Function} [beforeSelect] The parent's check before a method is selected
 * @return {Object} The mounted form, on a monthly donation
 */
function mountWithMethod( paymentMethod, beforeSelect ) {
	return VueTestUtils.shallowMount( PaymentMethodForm, {
		props: { donation: Object.assign( {}, DONATION, { paymentMethod } ), beforeSelect },
		global: { provide: { params: { gateway: 'gravy', paymentMethods: US_METHODS } } }
	} );
}

/**
 * @param {Object} wrapper The mounted form
 * @param {string} frequency The frequency the donor changes to
 * @return {Promise}
 */
function changeFrequency( wrapper, frequency ) {
	return wrapper.setProps( {
		donation: Object.assign( {}, wrapper.props( 'donation' ), { frequency } )
	} );
}

describe( 'ComboWiki payment method when the donor changes frequency', () => {
	it( 'goes back to the picker when ACH is open and the donor changes to one-time', async () => {
		const wrapper = mountWithMethod( 'ach' );
		expect( wrapper.find( '.payment-form__selected' ).exists() ).toBe( true );

		await changeFrequency( wrapper, 'once' );

		expect( wrapper.vm.availablePaymentMethods ).toEqual( [ 'card' ] );
		expect( wrapper.vm.paymentMethod ).toBe( '' );
		expect( wrapper.find( '.payment-form__selected' ).exists() ).toBe( false );
		expect( wrapper.find( '.payment-form__methods' ).exists() ).toBe( true );
		expect( wrapper.emitted( 'onPaymentMethodChange' ) ).toEqual( [ [ '' ] ] );
	} );

	it( 'keeps the details the donor already entered', async () => {
		const wrapper = mountWithMethod( 'ach' );

		await changeFrequency( wrapper, 'once' );

		expect( wrapper.emitted( 'onDonorDetailsChange' ) ).toBeUndefined();
	} );

	it( 'does not run the form validation on the way back to the picker', async () => {
		const beforeSelect = jest.fn( () => true );
		const wrapper = mountWithMethod( 'ach', beforeSelect );
		// Mounting with a method open validates once, as a URL preselection would
		const callsBefore = beforeSelect.mock.calls.length;

		await changeFrequency( wrapper, 'once' );

		expect( beforeSelect ).toHaveBeenCalledTimes( callsBefore );
		expect( wrapper.vm.paymentMethod ).toBe( '' );
	} );

	it( 'keeps ACH open when the donor changes between recurring frequencies', async () => {
		const wrapper = mountWithMethod( 'ach' );

		await changeFrequency( wrapper, 'year' );

		expect( wrapper.vm.paymentMethod ).toBe( 'ach' );
		expect( wrapper.emitted( 'onPaymentMethodChange' ) ).toBeUndefined();
	} );

	it( 'keeps card open when the donor changes to one-time', async () => {
		const wrapper = mountWithMethod( 'card' );

		await changeFrequency( wrapper, 'once' );

		expect( wrapper.vm.paymentMethod ).toBe( 'card' );
		expect( wrapper.emitted( 'onPaymentMethodChange' ) ).toBeUndefined();
	} );
} );

// No method sets supportsMonthly or supportsAnnual yet, so these tests set them on the
// component's config, as a method added later would
describe( 'ComboWiki payment method that does not support a recurring frequency', () => {
	it( 'is not offered at a frequency whose flag is false', async () => {
		const wrapper = mountWithMethod( '' );
		wrapper.vm.paymentMethodConfig.ach.supportsAnnual = false;

		await changeFrequency( wrapper, 'year' );
		expect( wrapper.vm.availablePaymentMethods ).toEqual( [ 'card' ] );

		await changeFrequency( wrapper, 'month' );
		expect( wrapper.vm.availablePaymentMethods ).toEqual( [ 'card', 'ach' ] );
	} );

	it( 'goes back to the picker when the donor changes to yearly and the method has supportsAnnual false', async () => {
		const wrapper = mountWithMethod( 'ach' );
		wrapper.vm.paymentMethodConfig.ach.supportsAnnual = false;

		await changeFrequency( wrapper, 'year' );

		expect( wrapper.vm.paymentMethod ).toBe( '' );
		expect( wrapper.emitted( 'onPaymentMethodChange' ) ).toEqual( [ [ '' ] ] );
	} );

	it( 'goes back to the picker when the donor changes to monthly and the method has supportsMonthly false', async () => {
		const wrapper = mountWithMethod( 'card' );
		wrapper.vm.paymentMethodConfig.card.supportsMonthly = false;
		await changeFrequency( wrapper, 'year' );
		expect( wrapper.vm.paymentMethod ).toBe( 'card' );

		await changeFrequency( wrapper, 'month' );

		expect( wrapper.vm.availablePaymentMethods ).toEqual( [ 'ach' ] );
		expect( wrapper.vm.paymentMethod ).toBe( '' );
		expect( wrapper.emitted( 'onPaymentMethodChange' ) ).toEqual( [ [ '' ] ] );
	} );
} );
