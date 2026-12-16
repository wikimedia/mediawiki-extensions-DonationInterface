<template>
	<main class="combo-wiki__wrapper">
		<div class="combo-wiki__container">
			<section class="combo-wiki__form">
				<!-- Intro -->
				<div class="gap--2">
					<h1 class="heading heading--2">
						{{ $i18n( 'combowiki-intro-heading' ).text() }}
					</h1>
					<p class="text text--base">
						{{ $i18n( 'combowiki-intro-text' ).text() }}
					</p>
				</div>

				<!-- Frequency Selector -->
				<div class="fieldset">
					<frequency-selector v-model="donation.frequency"></frequency-selector>
				</div>

				<!-- Amount Selector -->
				<amount-selector
					v-model="donation.amount"
					:country="donation.country"
					:pay-fee="donation.payFee"
					:frequency="donation.frequency"
					:currency="donation.currency"
					:countries="countries"
					:messages="messages.amount"
					:status="status.amount"
					:min-amount="amountLimits.min"
					:max-amount="amountLimits.max"
					@on-change="onAmountChange"
					@update:pay-fee="donation.payFee = $event"
					@update:country="onCountryChange"
				></amount-selector>

				<!-- Donor Info -->
				<div class="fieldset">
					<div class="fieldset__fields">
						<!-- Email opt-in -->
						<optin-fieldset
							v-if="showField( 'opt_in' )"
							v-model="donation.optIn"
							:messages="messages.optIn"
							:status="status.optIn"
							@on-change="( val ) => onInput( 'optIn' )"
						></optin-fieldset>

						<!-- Employer -->
						<employer-field
							v-if="showField( 'employer' )"
							v-model:employer="donation.employer"
							v-model:employer-id="donation.employerId"
							:is-required="isFieldRequired( 'employer' )"
						></employer-field>

						<!-- Sms Optin: rendered with :is so Vue never looks up an unregistered
							sms-optin tag on forms without the smsOptin variant -->
						<component
							:is="variantComponents.smsOptin"
							v-if="showSmsOptin && variantComponents.smsOptin"
							v-model:phone="donation.phone"
							v-model:sms-optin="donation.smsOptin"
							:is-required="isFieldRequired( 'sms_opt_in' ) && isFieldRequired( 'phone' )"
						></component>
					</div>
				</div>

				<!-- Hidden when returning to offer monthly convert: mounting the card form
					would create a new checkout session for a donation that is already made -->
				<payment-method-form
					v-if="!params.monthlyConvertReturn"
					:donation="chargedDonation"
					:before-select="() => validateAll().every( ( name ) => status[ name ] !== 'error' )"
					@donation-success="handleDonateResult"
					@donation-error="handleDonateError"
					@on-payment-method-change="( method ) => {
						donation.paymentMethod = method
					}"
					@on-donor-details-change="updateDonorDetails"
				></payment-method-form>

				<we-do-not-sell-text></we-do-not-sell-text>
				<more-info-links text-class="combo-wiki__link-container" :country-code="donation.country"></more-info-links>
				<loading-spinner></loading-spinner>
				<error-display></error-display>

				<!-- Recurring Convert Modal -->
				<recurring-convert
					v-if="appState.showRecurringConvert.value"
					:donation="donation"
					:language="params.language || 'en'"
					:order-id="params.order_id || ''"
					:charged-amount="Number( chargedDonation.amount ) || null"
					:thank-you-url="thankYouUrl"
					@close="redirectTargetUrl"
					@recurring-convert-submit="submitPreModalDonation"
				></recurring-convert>
			</section>
			<component :is="appeal" v-if="appeal"></component>
		</div>
	</main>
	<div v-if="showDebug" class="combo-wiki__debug">
		<pre>
Debug -
Frequency: {{ donation.frequency || "nothing yet" }} / {{ donation.currency }} {{ donation.amount || "no amount" }} /
Fee: {{ feeAmount }} /
Email Opt-in:{{ donation.optIn }} /
Payment Method: {{ donation.paymentMethod }} /
Employer: {{ donation.employer }}</pre>
		<pre> Debug - Donation: {{ donation }}</pre>
		<pre> Debug Request Params - {{ params }} </pre>
	</div>
</template>

<script>
const { defineComponent, computed, toRaw, inject, reactive } = require( 'vue' );
const { useFieldValidation } = require( '../composables/useFieldValidation.js' );
const ErrorDisplay = require( '../components/ErrorDisplay.vue' );
const FrequencySelector = require( '../components/FrequencySelector.vue' );
const PaymentMethodForm = require( '../components/PaymentMethodForm.vue' );
const OptInFieldset = require( '../components/OptIn.vue' );
const WeDoNotSellText = require( '../components/WeDoNotSellText.vue' );
const MoreInfoLinks = require( '../components/MoreInfoLinks.vue' );
const EmployerField = require( '../components/EmployerField.vue' );
const LoadingSpinner = require( '../components/LoadingSpinner.vue' );
const RecurringConvert = require( '../components/RecurringConvert.vue' );
const AmountSelector = require( '../components/AmountSelector.vue' );
const { getAppeal } = require( '../appeals.js' );
const {
	getFeeAmount,
	getMinAmount,
	getMaxAmount,
	roundLimitToCurrency,
	getFormattedAmount,
	getFormattedNumber
} = require( '../amountHelper.js' );
const { useAppState } = require( '../composables/useAppState.js' );
const { paymentMethodMap, donateParamMap, getGateway, logClientError } = require( '../api.js' );

module.exports = exports = defineComponent( {
	name: 'PaymentForm',

	components: {
		'error-display': ErrorDisplay,
		'frequency-selector': FrequencySelector,
		'amount-selector': AmountSelector,
		'payment-method-form': PaymentMethodForm,
		'we-do-not-sell-text': WeDoNotSellText,
		'optin-fieldset': OptInFieldset,
		'more-info-links': MoreInfoLinks,
		'employer-field': EmployerField,
		'loading-spinner': LoadingSpinner,
		'recurring-convert': RecurringConvert
	},
	inject: {
		params: { from: 'params' },
		variantComponents: { from: 'variantComponents', default: () => ( {} ) }
	},
	setup() {
		const params = inject( 'params' );
		const initialCurrency = params.currency || 'USD';
		const countries = params.wgDonationInterfaceCountries || {};
		const defaultCountry = params.country || 'US';
		function showField( name ) {
			return [ true, 'optional' ].includes( ( ( params.DonationInterfaceFormFields || {} ).shared || {} )[ name ] );
		}

		function getFrequencyUnit() {
			if ( !params.recurring ) {
				return 'once';
			}
			return params.frequency_unit;
		}
		/**
		 * Maps a WMF payment method code (cc, dd, apple, ...) to the PaymentMethodForm config key
		 * (card, adyen_card, ach, applepay, ...), but only when the server offers it on the
		 * gateway of that key.
		 *
		 * @param {string|null} wmfMethod WMF payment method code, e.g. from the payment_method param.
		 * @return {string|null} The PaymentMethodForm key, or null if the method isn't active.
		 */
		function toFormPaymentMethod( wmfMethod ) {
			const offeredGateways = ( params.paymentMethods || [] )
				.filter( ( entry ) => entry.method === wmfMethod )
				.map( ( entry ) => entry.gateway );
			if ( !wmfMethod || offeredGateways.length === 0 ) {
				return null;
			}
			return Object.keys( paymentMethodMap ).find( ( key ) => {
				const mapping = paymentMethodMap[ key ];
				return mapping.method === wmfMethod && offeredGateways.includes( mapping.gateway );
			} ) || null;
		}

		const donation = reactive( {
			firstName: null,
			lastName: null,
			email: null,
			frequency: getFrequencyUnit(),
			amount: Number( params.amount ) > 0 ? Number( params.amount ) : null,
			currency: initialCurrency,
			payFee: params.pay_the_fee === '1' || false,
			phone: null,
			country: defaultCountry,
			paymentMethod: toFormPaymentMethod( params.payment_method ),
			optIn: params.opt_in,
			employer: null,
			streetAddress: null,
			streetNumber: null,
			stateProvince: null,
			city: null,
			postalCode: null,
			fiscalNumber: null,
			employerId: 0,
			smsOptin: null,
			variant: params.variant || null,
			gateway_session_id: params.gateway_session_id || null
		} );
		// The limits the server's Amount validation checks, converted like the mustache forms
		// do, without rounding: 1 USD is 0.8677 EUR, so 0.87 EUR passes and 0.86 EUR fails
		const minAmount = computed( () => getMinAmount( donation.currency, params ) );
		const maxAmount = computed( () => getMaxAmount( donation.currency, params ) );
		// The same limits as amounts the donor can type, for the other amount input's
		// min and max and the error messages: the minimum rounded up, the maximum down
		const amountLimits = computed( () => ( {
			min: roundLimitToCurrency( minAmount.value, donation.currency, params, Math.ceil ),
			max: roundLimitToCurrency( maxAmount.value, donation.currency, params, Math.floor )
		} ) );
		const formatAmount = ( amount ) => getFormattedAmount( amount, params.language, donation.currency, donation.country );
		// A change of currency reloads the page, so the messages can be built once
		const minMessage = mw.msg( 'donate_interface-smallamount-error', formatAmount( amountLimits.value.min ) );
		const rules = params.wgDonationInterfaceAmountRules;
		// Same message and parameters as the server's Amount validation, with the
		// amounts grouped the donor's way (27,000 in English, 27.000 in German)
		const formatNumber = ( amount, currency ) => getFormattedNumber( amount, params.language, currency, donation.country );
		const maxMessage = rules && rules.max ? mw.msg(
			'donate_interface-bigamount-error',
			formatNumber( amountLimits.value.max, donation.currency ),
			donation.currency,
			params.wgDonationInterfaceMajorGiftsEmail,
			formatNumber( Math.floor( getMaxAmount( 'USD', params ) ), 'USD' )
		) : '';

		const appState = useAppState();

		const validationRules = {
			amount: [
				{
					required: true,
					message: minMessage
				},
				{
					callback: () => !( Number( donation.amount ) > 0 ) || Number( donation.amount ) < minAmount.value,
					message: minMessage
				},
				{
					callback: () => Number( donation.amount ) > maxAmount.value,
					message: maxMessage
				}
			]
		};
		if ( showField( 'opt_in' ) ) {
			validationRules.optIn = [
				{
					required: true,
					message: mw.message( 'donate_interface-error-msg-opt_in' ).text()
				}
			];
		}
		const { validateAll, status, messages, onInput, onBlur } = useFieldValidation( validationRules, donation );

		/**
		 * Checks the amount as soon as it changes, so the donor sees straight away when
		 * it's under the minimum or over the maximum, and the error clears once it's valid.
		 * An empty amount keeps its state until the donor submits.
		 */
		function onAmountChange() {
			onInput( 'amount' );
			onBlur( 'amount' );
		}
		return {
			appState,
			validateAll,
			amountLimits,
			onAmountChange,
			countries,
			donation,
			messages,
			status,
			onInput,
			showField,
			toFormPaymentMethod
		};
	},
	data() {
		return {
			thankYouUrl: null,
			showDebug: false
		};
	},
	computed: {
		appeal() {
			return getAppeal( this.params.appeal );
		},
		showSmsOptin() {
			return this.showField( 'sms_opt_in' ) && this.showField( 'phone' );
		},
		feeAmount() {
			return getFeeAmount( this.donation, this.params );
		},
		chargedDonation() {
			// What the payment methods charge, which includes the fee when the donor opts in.
			// Computed from the donation itself, so a change made just before submitting
			// (e.g. the monthly convert modal) is charged as shown.
			// An amount from the URL never includes the fee: pay_the_fee=1 only ticks the box.
			if ( !this.feeAmount ) {
				// payFee stays set when the fee can't be covered (the checkbox is hidden),
				// and it is sent as pay_the_fee, so only keep it when the fee is charged
				return this.donation.payFee ? Object.assign( {}, this.donation, { payFee: false } ) : this.donation;
			}
			const total = Math.round( ( Number( this.donation.amount ) + this.feeAmount ) * 100 ) / 100;
			return Object.assign( {}, this.donation, { amount: total } );
		}
	},

	methods: {
		isFieldRequired( name ) {
			return ( ( this.params.DonationInterfaceFormFields || {} ).shared || {} )[ name ] === true;
		},
		/**
		 * Copies what the donor typed in the details form into the donation.
		 *
		 * @param {Object} details Keyed by server field name, e.g. state_province
		 */
		updateDonorDetails( details ) {
			for ( const [ fieldName, value ] of Object.entries( details ) ) {
				this.donation[ donateParamMap[ fieldName ] ] = value;
			}
		},
		redirectTargetUrl( targetUrl ) {
			window.location.assign(
				targetUrl ||
					this.thankYouUrl ||
					this.params.DonationInterfaceThankYouPage
			);
		},
		onCountryChange( country ) {
			const countryConfig = this.countries[ country ];
			if ( !countryConfig ) {
				return;
			}

			const previousCurrency = this.donation.currency;
			const newCurrency = countryConfig.currency || 'USD';

			const url = new URL( window.location.href );
			url.searchParams.set( 'country', country );
			url.searchParams.set( 'currency', newCurrency );
			this.keepFrequencyInUrl( url );
			this.keepAmountInUrl( url, previousCurrency, newCurrency );
			this.keepPresetAmountParamsInUrl( url, previousCurrency, newCurrency );
			this.redirectTargetUrl( url.toString() );
		},
		/**
		 * Puts the chosen frequency in the URL so the reloaded page selects it again.
		 * A one time gift sets recurring=0 rather than removing it, because Special:Donate
		 * fills a missing recurring from the session, e.g. from an earlier monthly banner.
		 *
		 * @param {URL} url
		 */
		keepFrequencyInUrl( url ) {
			const frequency = this.donation.frequency;
			if ( frequency === 'once' ) {
				url.searchParams.set( 'recurring', '0' );
				url.searchParams.delete( 'frequency_unit' );
			} else if ( frequency ) {
				url.searchParams.set( 'recurring', '1' );
				url.searchParams.set( 'frequency_unit', frequency );
			}
		},
		/**
		 * Keeps the amount when the new country uses the same currency, e.g. Italy to Spain.
		 * In a different currency the old number means a different gift, so the donor picks again.
		 *
		 * @param {URL} url
		 * @param {string} previousCurrency
		 * @param {string} newCurrency
		 */
		keepAmountInUrl( url, previousCurrency, newCurrency ) {
			if ( newCurrency === previousCurrency && Number( this.donation.amount ) > 0 ) {
				url.searchParams.set( 'amount', this.donation.amount );
			} else {
				url.searchParams.delete( 'amount' );
			}
		},

		/**
		 * Keeps the URL params that pick the preset amounts when the new country uses the same
		 * currency, e.g. Italy (EUR) to Spain (EUR). They are amounts in the currency of the
		 * banner or email, e.g. 3 EUR is not 3 JPY, so a new currency gets the default presets instead.
		 *
		 * @param {URL} url
		 * @param {string} previousCurrency
		 * @param {string} newCurrency
		 */
		keepPresetAmountParamsInUrl( url, previousCurrency, newCurrency ) {
			if ( newCurrency !== previousCurrency ) {
				const amountParams = [ 'amountOptions', 'hpc', 'mrc', 'hpcCurrency', 'hpcSet' ];
				amountParams.forEach( ( param ) => url.searchParams.delete( param ) );
			}
		},
		/**
		 * The error shown when a donation fails. It asks the donor to contact Donor Services
		 * and gives the order ID on its own line, so they can find the donation in the logs.
		 *
		 * @param {string} [orderId] The failed donation's order ID. If there isn't one,
		 *  the reference line is left out.
		 * @return {string} HTML for ErrorDisplay
		 */
		paymentFailedMessage( orderId ) {
			const message = this.$i18n( 'donate_interface-processing-error', this.params.wgDonationInterfaceProblemsEmail ).text();
			if ( !orderId ) {
				return message;
			}
			return message + '<br>' +
				this.$i18n( 'donate_interface-error-reference', mw.html.escape( orderId ) ).text();
		},
		handleDonateResult( result ) {
			const response = result.result;
			if ( response.isFailed ) {
				// do we want this to appear here or to pass it through
				this.appState.setError( this.paymentFailedMessage( this.params.order_id ) );
				this.appState.setLoading( false );
				return;
			}
			if ( response.errors ) {
				// do we want this to appear here or is this mid flow
				this.appState.setError( mw.html.escape( this.params.order_id ) + ' ' + this.$i18n( 'combowiki-payment-incomplete' ).text() );
				this.appState.setLoading( false );
				return;
			}

			// Store backend-generated Thank-You page URL for modal usage
			this.thankYouUrl = response.thankYouPage || response.redirect;

			if ( this.donation.frequency === 'once' && !response.redirect && response.canShowMonthlyConvert ) {
				this.appState.setShowRecurringConvert( true );
			} else {
				// Payment method components should handle responses with formData
				// To prevent two redirects racing each other
				const hasFormData = response.formData && Object.keys( response.formData ).length > 0;
				if ( !hasFormData ) {
					this.redirectTargetUrl( response.redirect );
				}

			}
		},
		handleDonateError( error, failure ) {
			this.appState.setLoading( false );
			// Override the default error message if the type of error is fixable by donors taking
			// a specific action. These errors should be specific and leave zero ambiguity.
			if ( error && error.type === 'validation' ) {
				this.appState.setError( error.messages.join( ' ' ) );
				return;
			}
			this.appState.setError( this.paymentFailedMessage( this.params.order_id ) );
			const action = 'di_donate_' + getGateway( this.donation.paymentMethod );
			mw.log.error( action + ' failed', error, failure );
			logClientError( {
				message: action + ' failed for order_id ' + this.params.order_id + ': ' +
					JSON.stringify( { error, failure } ),
				file: 'PaymentForm.vue'
			} );
		},
		submitPreModalDonation( updatedDonation ) {
			const api = require( '../api.js' );

			if ( updatedDonation ) {
				if ( updatedDonation.frequency !== this.donation.frequency ) {
					// A monthly ask is charged exactly as shown in the modal, like the post donation convert
					updatedDonation.payFee = false;
				}
				Object.assign( this.donation, updatedDonation );
			}

			this.appState.setLoading( true );
			api.submitDonation( toRaw( this.chargedDonation ) )
				.then( ( result ) => {
					this.handleDonateResult( result );
				} )
				.catch( ( error, failure ) => {
					this.handleDonateError( error, failure );
				} );
		}
	},

	mounted() {
		const urlParams = new URLSearchParams( window.location.search );
		// ?debug=1 shows the donation and params dump below the form, for local testing
		this.showDebug = urlParams.get( 'debug' ) === '1';
		if ( urlParams.get( 'debugMonthlyConvert' ) === '1' ) {
			this.appState.setShowRecurringConvert( true );
		}
		if ( this.params.monthlyConvertReturn ) {
			// Back on Special:Donate after a one-time donation that went through a
			// redirect such as 3DS. The donation is complete, so offer monthly convert.
			Object.assign( this.donation, {
				amount: Number( this.params.amount ) > 0 ? Number( this.params.amount ) : null,
				currency: this.params.currency,
				country: this.params.country,
				paymentMethod: this.toFormPaymentMethod( this.params.payment_method )
			} );
			this.thankYouUrl = this.params.DonationInterfaceThankYouPage;
			this.appState.setShowRecurringConvert( true );
		}
		// for debugging errors
		if ( urlParams.get( 'debugError' ) ) {
			this.appState.setError( this.paymentFailedMessage( this.params.order_id ) );
		}
		// for debugging the loading spinner
		if ( urlParams.get( 'debugLoading' ) ) {
			this.appState.setLoading( true );
		}
		// DonateGatewayResult sends the donor back here with paymentFailed=1 when a
		// payment that went through a redirect (such as 3DS) fails. Show the error
		// once and remove the flag, so a reload or Try Again gives a clean form.
		// The reference is the failed order's ID from the redirect, as params.order_id
		// belongs to the donor's next attempt.
		if ( urlParams.get( 'paymentFailed' ) === '1' ) {
			this.appState.setError( this.paymentFailedMessage( this.params.failedOrderId ) );
			const url = new URL( window.location.href );
			url.searchParams.delete( 'paymentFailed' );
			url.searchParams.delete( 'failedOrderId' );
			window.history.replaceState( {}, '', url );
		}
	}
} );
</script>
