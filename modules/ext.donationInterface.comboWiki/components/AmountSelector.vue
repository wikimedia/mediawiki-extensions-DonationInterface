<template>
	<div class="fieldset">
		<!-- Button Stack -->
		<cdx-field :status="fieldStatus" :messages="fieldMessages">
			<!-- Label -->
			<div class="fieldset__label">
				<p class="text text--base">
					<strong>{{ amountHeading }}</strong>
				</p>
				<!-- Country Component -->
				<country-selector
					:model-value="country"
					:countries="countries"
					@country-change="$emit( 'update:country', $event )"
				></country-selector>
			</div>
			<div class="fiedlset__button-grid">
				<!-- Fixed Amounts -->
				<cdx-toggle-button
					v-for="amount in presetAmounts"
					:key="amount"
					:model-value="!otherAmount && Number( modelValue ) === amount"
					@update:model-value="selectAmount( amount )"
				>
					{{ formattedAmount( amount ) }}
				</cdx-toggle-button>
				<!-- Custom Amount -->
				<!-- min and max let the arrows stop at the limits. step any, so an amount
					with cents isn't invalid for the default step of 1 -->
				<cdx-text-input
					ref="otherAmountInput"
					:model-value="otherAmount"
					input-type="number"
					:min="minAmount"
					:max="maxAmount"
					step="any"
					class="custom-amount"
					:placeholder="$i18n( 'donate_interface-other' ).text()"
					@update:model-value="setOtherAmount"
				>
				</cdx-text-input>
			</div>
			<!-- Pay the fee, shown once there is an amount to base the fee on -->
			<cdx-checkbox
				v-if="canCoverFee"
				class="combo-wiki__amount-cover-fees"
				:model-value="payFee"
				@update:model-value="$emit( 'update:payFee', $event )"
			>
				{{ $i18n( 'combowiki-cover-fees', formattedAmount( suggestedFee ) ).text() }}
			</cdx-checkbox>
		</cdx-field>
	</div>
</template>

<script>
const { defineComponent, ref, computed, inject } = require( 'vue' );
const { CdxToggleButton, CdxTextInput, CdxCheckbox, CdxField } = require( '@wikimedia/codex' );
const { getAmountHeading } = require( '../frequencyOptions.js' );
const CountrySelector = require( './CountrySelectorInline.vue' );
const { getSuggestedFee, canCoverFee, getFormattedAmount, getPresetAmounts, limitTypedDecimals } = require( '../amountHelper.js' );

module.exports = exports = defineComponent( {
	name: 'AmountSelector',
	components: {
		'cdx-toggle-button': CdxToggleButton,
		'cdx-text-input': CdxTextInput,
		'cdx-checkbox': CdxCheckbox,
		'cdx-field': CdxField,
		'country-selector': CountrySelector
	},
	inject: {
		params: { from: 'params' }
	},
	props: {
		// A number from the presets, or the string typed into the other amount field
		modelValue: {
			type: [ Number, String ],
			default: null
		},
		frequency: {
			type: String,
			default: 'once'
		},
		country: {
			type: String,
			default: ''
		},
		countries: {
			type: Object,
			default: () => ( {} )
		},
		currency: {
			type: String,
			default: ''
		},
		payFee: {
			type: Boolean,
			default: false
		},
		status: {
			type: String,
			default: 'default'
		},
		messages: {
			type: Object,
			default: () => ( {} )
		},
		// The lowest and highest amounts the donor can type, undefined for no limit
		minAmount: {
			type: Number,
			default: undefined
		},
		maxAmount: {
			type: Number,
			default: undefined
		}
	},
	emits: [ 'update:modelValue', 'update:country', 'update:payFee', 'onChange' ],
	// What is charged, including the fee, is worked out by PaymentForm from the same
	// helpers, so it is up to date as soon as the donation changes
	setup: ( props ) => {
		const params = inject( 'params' );
		return {
			suggestedFee: computed( () => getSuggestedFee( props.modelValue, props.currency, params ) ),
			canCoverFee: computed( () => canCoverFee( props.modelValue, props.currency, params ) ),
			presetAmounts: computed( () => getPresetAmounts( props.currency, params ) ),
			otherAmount: ref( '' ),
			// Whether the browser couldn't read what was typed as a number, such as
			// 12,00.355, see setOtherAmount
			hasBadInput: ref( false )
		};
	},
	computed: {
		amountHeading() {
			return getAmountHeading( this.frequency );
		},
		formattedAmount() {
			return ( amount ) => getFormattedAmount( amount, this.params.language, this.currency, this.country );
		},
		// Otherwise the form's checks would say no amount was chosen, as the amount is empty
		fieldStatus() {
			return this.hasBadInput ? 'error' : this.status;
		},
		fieldMessages() {
			return this.hasBadInput ?
				{ error: this.$i18n( 'donate_interface-error-msg-invalid-amount' ).text() } :
				this.messages;
		}
	},
	methods: {
		selectAmount( value ) {
			if ( this.hasBadInput ) {
				// With a bad input, such as 12,00.355, the field reports an empty value, so
				// otherAmount is already empty and Vue wouldn't clear the text on screen
				this.nativeOtherAmountInput().value = '';
				this.hasBadInput = false;
			}
			this.otherAmount = '';
			this.$emit( 'update:modelValue', value );
			this.$emit( 'onChange', value );
		},
		// Sets amount from the URL
		setAmount() {
			// Keep the string as it was in the URL, so 1.20 isn't shown as 1.2
			const urlAmount = String( this.params.amount ).trim();
			const amount = Number( urlAmount );
			// Make sure it's actually a number
			if ( !isFinite( amount ) || amount <= 0 ) {
				return;
			}
			// Set the amounts
			if ( this.presetAmounts.includes( amount ) ) {
				this.selectAmount( amount );
			} else {
				this.setOtherAmount( urlAmount );
			}
		},
		// The input element inside the Codex field, undefined before the field is drawn
		nativeOtherAmountInput() {
			const field = this.$refs.otherAmountInput;
			return field && field.$el.querySelector( 'input' );
		},
		setOtherAmount( value ) {
			// Safari and Firefox let the donor type text that isn't a number, such as
			// 12,00.355, into a number field. The field then reports an empty value, so the
			// only sign of it is the field's validity.
			const input = this.nativeOtherAmountInput();
			this.hasBadInput = Boolean( input && input.validity.badInput );
			this.otherAmount = value;
			// Cut off the decimals the currency doesn't have as the donor types, so 1.339 shows as 1.33
			const limited = limitTypedDecimals( value, this.currency, this.params );
			if ( limited !== value ) {
				// Set once the typed value has rendered. Setting it straight away would leave
				// the value as it was before the key press, so Vue wouldn't update the field
				// and the extra digit would stay on screen.
				this.$nextTick( () => {
					this.otherAmount = limited;
				} );
			}
			const amount = limited === '' ? null : Number( limited );
			this.$emit( 'update:modelValue', amount );
			this.$emit( 'onChange', amount );
		}
	},
	created() {
		this.setAmount();
	}
} );
</script>
