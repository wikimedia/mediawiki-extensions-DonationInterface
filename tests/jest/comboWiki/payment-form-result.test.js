/* global describe it expect jest beforeEach afterAll */

const VueTestUtils = require( '@vue/test-utils' );

// Keeps the client error log from posting to the API when a donation fails
jest.mock( '../../../modules/ext.donationInterface.comboWiki/api.js', () => Object.assign(
	{}, jest.requireActual( '../../../modules/ext.donationInterface.comboWiki/api.js' ), { logClientError: jest.fn() }
) );

const PaymentForm = require( '../../../modules/ext.donationInterface.comboWiki/views/PaymentForm.vue' );
const PaymentMethodForm = require( '../../../modules/ext.donationInterface.comboWiki/components/PaymentMethodForm.vue' );
const { useAppState } = require( '../../../modules/ext.donationInterface.comboWiki/composables/useAppState.js' );

// useAppState() hands back the same refs PaymentForm writes to.
const appState = useAppState();

const THANK_YOU_URL = 'https://thankyou.example.org/wiki/Thank_You/en?amount=10.00&order_id=1336.1';

// Params for a normal visit to Special:Donate
const PARAMS = {
	amount: '0.00',
	country: 'US',
	currency: 'USD',
	order_id: '1336.1',
	payment_method: 'cc',
	gateway: 'adyen',
	paymentMethods: [ { method: 'cc', gateway: 'adyen' } ],
	language: 'en',
	monthlyConvertReturn: false,
	wgDonationInterfaceAmountRules: { currency: 'USD', min: 1, max: 12000 },
	wgDonationInterfaceProblemsEmail: 'donate@example.org',
	wgDonationInterfaceCurrencyRates: { USD: 1 }
};

// jsdom can't navigate, so the redirect itself is replaced
const redirectTargetUrl = jest.spyOn( PaymentForm.methods, 'redirectTargetUrl' ).mockImplementation( () => {} );

afterAll( () => {
	redirectTargetUrl.mockRestore();
} );

/**
 * Mounts the form and has PaymentMethodForm report a successful API result for a donation.
 *
 * @param {string} frequency
 * @param {Object} response The API's result
 * @return {Promise<Object>}
 */
const donationSucceeds = async ( frequency, response ) => {
	const wrapper = VueTestUtils.shallowMount( PaymentForm, {
		global: {
			provide: { params: PARAMS },
			stubs: { 'sms-optin': true }
		}
	} );
	// donation comes from setup(), which setData doesn't reach
	Object.assign( wrapper.vm.donation, { frequency } );
	await wrapper.vm.$nextTick();
	wrapper.findComponent( PaymentMethodForm ).vm.$emit( 'donationSuccess', {
		result: Object.assign( { isFailed: false, canShowMonthlyConvert: true, thankYouPage: THANK_YOU_URL }, response )
	} );
	return wrapper;
};

describe( 'ComboWiki payment form after a successful donation', () => {
	beforeEach( () => {
		// useAppState.js holds its refs at module scope, so reset them by hand
		appState.setShowRecurringConvert( false );
	} );

	it( 'leaves the redirect to the payment method when the API sends form data to post', async () => {
		// e.g. AdyenCardForm posting to the card issuer's 3D Secure page
		await donationSucceeds( 'month', {
			redirect: 'https://bank.example/3ds',
			formData: { PaReq: 'PAREQ', MD: 'MD', TermUrl: 'https://donate.example/return' }
		} );
		expect( redirectTargetUrl ).not.toHaveBeenCalled();
	} );

	it.each( [
		[ 'no form data', {} ],
		[ 'form data as an empty array', { formData: [] } ],
		[ 'empty form data', { formData: {} } ],
		[ 'null form data', { formData: null } ]
	] )( 'redirects the donor when the API sends %s', async ( label, response ) => {
		await donationSucceeds( 'month', Object.assign( { redirect: 'https://thankyou.wiki' }, response ) );
		expect( redirectTargetUrl ).toHaveBeenCalledWith( 'https://thankyou.wiki' );
	} );

	it( 'offers monthly convert instead of redirecting a one-time donation with no redirect', async () => {
		await donationSucceeds( 'once', { formData: [] } );
		expect( redirectTargetUrl ).not.toHaveBeenCalled();
		expect( appState.showRecurringConvert.value ).toBe( true );
	} );

	it( 'does not offer monthly convert for failed payments', async () => {
		// e.g. AdyenCardForm posting to the card issuer's 3D Secure page
		await donationSucceeds( 'month', {
			canShowMonthlyConvert: false
		} );
		expect( redirectTargetUrl ).toHaveBeenCalled();
	} );
} );

describe( 'ComboWiki payment form after a donation that failed', () => {
	// Asks the donor to contact Donor Services, with the order ID on a second line
	const PAYMENT_FAILED = 'donate_interface-processing-error:[donate@example.org]' +
		'<br>donate_interface-error-reference:[1336.1]';

	const mountForm = () => VueTestUtils.shallowMount( PaymentForm, {
		global: {
			provide: { params: PARAMS },
			stubs: { 'sms-optin': true }
		}
	} );

	beforeEach( () => {
		appState.clearError();
	} );

	it( 'shows the payment failed error when the API says the payment failed', async () => {
		const wrapper = mountForm();
		wrapper.findComponent( PaymentMethodForm ).vm.$emit( 'donationSuccess', {
			result: { isFailed: true }
		} );
		expect( appState.error.value ).toBe( PAYMENT_FAILED );
		expect( redirectTargetUrl ).not.toHaveBeenCalled();
	} );

	it( 'shows the payment failed error when the donation call errors', async () => {
		const wrapper = mountForm();
		wrapper.findComponent( PaymentMethodForm ).vm.$emit( 'donationError', { error: 'internal_error' } );
		expect( appState.error.value ).toBe( PAYMENT_FAILED );
	} );

	it( 'keeps validation errors specific so the donor can fix them', async () => {
		const wrapper = mountForm();
		wrapper.findComponent( PaymentMethodForm ).vm.$emit( 'donationError', {
			type: 'validation',
			messages: [ 'Please enter a valid email address.' ]
		} );
		expect( appState.error.value ).toBe( 'Please enter a valid email address.' );
	} );
} );
