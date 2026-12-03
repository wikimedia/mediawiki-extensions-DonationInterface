<template>
	<div
		id="braintree-venmo"
		class="payment-method-form"
	>
		<method-submit>
			<cdx-button
				v-show="ready"
				action="progressive"
				weight="primary"
				class="combo-wiki__button-submit"
				@click="startVenmo"
			>
				{{ $i18n( 'combowiki-method-venmo' ).text() }}
			</cdx-button>
		</method-submit>
	</div>
</template>

<script>
/* global braintree */
const { defineComponent, inject, onMounted, ref, watch } = require( 'vue' );
const { hasValidWalletName, hasValidWalletEmail, showWalletFallbackFields } = require( 'ext.donationInterface.walletFallback' );
const { CdxButton } = require( '@wikimedia/codex' );
const MethodSubmit = require( './MethodSubmit.vue' );

let scriptsLoaded = null;

// Docs: https://github.com/braintree/braintree-web/blob/main/src/venmo/shared/errors.js
// Customer canceled mid-process, e.g., clicking on 'x'
const CANCEL_CODES = [
	'VENMO_CUSTOMER_CANCELED',
	'VENMO_DESKTOP_CANCELED',
	'VENMO_MOBILE_POLLING_TOKENIZATION_CANCELED'
];

function loadScripts( scripts ) {
	if ( !scriptsLoaded ) {
		scriptsLoaded = scripts.reduce(
			( previous, src ) => previous.then( () => mw.loader.getScript( src ) ),
			Promise.resolve()
		);
	}
	return scriptsLoaded;
}

module.exports = exports = defineComponent( {
	name: 'BraintreeVenmo',
	components: {
		'cdx-button': CdxButton,
		'method-submit': MethodSubmit
	},
	props: {
		donation: {
			type: Object,
			required: true
		},
		donorDetails: {
			type: Object,
			default: null
		}
	},
	emits: [ 'submit', 'error', 'ready' ],

	setup( props, ctx ) {
		const params = inject( 'params' );
		const config = params.braintreeConfiguration || {};
		const ready = ref( false );
		let venmoInstance = null;
		let deviceData = null;
		const donorDetailsValid = () => !props.donorDetails || props.donorDetails.validate();

		const emitError = ( error ) => {
			// The donor closed the Venmo pop-up or backed out in the app:
			// leave them on the form to try again, like PayPal's onCancel
			if ( !CANCEL_CODES.includes( error.code ) ) {
				ctx.emit( 'error', error );
			}
		};

		function getPaymentMethodUsage() {
			return props.donation.frequency === 'month' || props.donation.frequency === 'year' ? 'multi_use' : 'single_use';
		}

		function submitApproved( payload ) {
			const details = payload.details || {};
			const payerInfo = details.payerInfo || {};
			const sendData = {
				payment_token: payload.nonce,
				device_data: deviceData,
				user_name: details.username,
				gateway_session_id: details.paymentContextId,
				first_name: payerInfo.firstName || details.firstName,
				last_name: payerInfo.lastName || details.lastName,
				email: payerInfo.email || details.email,
				phone: payerInfo.phoneNumber,
				street_address: payerInfo.shippingAddress,
				customer_id: payerInfo.externalId
			};

			if ( !hasValidWalletName( sendData.first_name ) ||
				!hasValidWalletName( sendData.last_name ) ||
				!hasValidWalletEmail( sendData.email ) ) {
				showWalletFallbackFields(
					$( '#braintree-venmo' ),
					sendData.email,
					( firstName, lastName, email ) => {
						sendData.first_name = firstName;
						sendData.last_name = lastName;
						sendData.email = email;
						ctx.emit( 'submit', sendData );
					}
				);
				return;
			}

			ctx.emit( 'submit', sendData );
		}

		let venmoClient = null;
		let instanceError = null;
		// Counts the instances made, so a slow create() can't replace a newer one
		let instanceCount = 0;

		/**
		 * @return {Promise<Object>} The Venmo instance for the donation on the form
		 */
		function createInstance() {
			const options = {
				client: venmoClient,
				allowDesktop: true,
				mobileWebFallBack: true,
				allowNewBrowserTab: true,
				allowDesktopWebLogin: false,
				paymentMethodUsage: getPaymentMethodUsage()
			};
			// Braintree rejects an empty amount, or one with more than 3 decimals
			const amount = Number( props.donation.amount );
			if ( amount > 0 ) {
				options.totalAmount = amount.toFixed( 2 );
			}
			return braintree.venmo.create( options );
		}

		/**
		 * Makes the instance for the donation on the form before the donor clicks, so the
		 * click only has to call tokenize(). Braintree reads the amount and usage only when
		 * the instance is made, and the button is drawn before the donor chooses an amount.
		 *
		 * @return {Promise}
		 */
		function prepareInstance() {
			const count = ++instanceCount;
			// Not tokenized while the new one is made, so it can't use the old amount
			venmoInstance = null;
			return createInstance().then( ( newInstance ) => {
				if ( count === instanceCount ) {
					venmoInstance = newInstance;
					instanceError = null;
				}
			}, ( error ) => {
				if ( count === instanceCount ) {
					instanceError = error;
				}
			} );
		}

		// Remakes the instance when the donation changes. Made in setup() so Vue stops it
		// when the component unmounts, e.g. when the donor changes the payment method;
		// a watch made after an await isn't stopped.
		// 'sync' so any changes made on the form are in the instance.
		watch(
			() => [ props.donation.frequency, props.donation.amount ],
			() => {
				// Until setUpVenmo() has finished, which then makes the first instance itself
				if ( venmoClient ) {
					prepareInstance();
				}
			},
			{ flush: 'sync' }
		);

		/**
		 * Loads the Braintree scripts and makes the instance.
		 */
		async function setUpVenmo() {
			await loadScripts( config.scripts || [] );
			const client = await braintree.client.create( { authorization: config.clientToken } );
			deviceData = ( await braintree.dataCollector.create( { client } ) ).deviceData;

			// Set last so the watch only makes instances once the client is ready
			venmoClient = client;
			await prepareInstance();
			if ( instanceError ) {
				throw instanceError;
			}
			ready.value = true;
			ctx.emit( 'ready' );
		}

		onMounted( async () => {
			try {
				await setUpVenmo();
			} catch ( error ) {
				emitError( error );
			}
		} );

		function startVenmo() {
			if ( !donorDetailsValid() ) {
				return;
			}
			if ( !venmoInstance ) {
				// Still being made, or making it failed
				if ( instanceError ) {
					emitError( instanceError );
				}
				return;
			}

			venmoInstance.tokenize()
				.then( ( payload ) => {
					if ( payload ) {
						submitApproved( payload );
					}
				} )
				.catch( emitError );
		}

		return {
			ready,
			startVenmo
		};
	}
} );
</script>
