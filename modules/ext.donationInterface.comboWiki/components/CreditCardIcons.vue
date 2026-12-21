<template>
	<span v-if="iconsToShow.length" class="combo-wiki__cc-icons">
		<img
			v-for="brand in iconsToShow"
			:key="brand"
			:src="`${ADYEN_CDN}${brand}.svg`"
			:alt="BRAND_LABELS[brand] || brand"
			class="combo-wiki__cc-icon"
			aria-hidden="true"
			width="38"
			height="24"
		>
	</span>
</template>

<script>
const { defineComponent, computed } = require( 'vue' );

const ADYEN_CDN = 'https://checkoutshopper-live.cdn.adyen.com/checkoutshopper/images/logos/';

// Display order for certain supported brands
// for 'nyce', 'pulse', 'star' also supported but Adyen not show on their iframe, so we hide too
const SUPPORTED_BRANDS = [ 'maestro', 'amex', 'cup', 'diners', 'discover', 'jcb', 'maestro_usa', 'mc', 'visa' ];

const BRAND_LABELS = {
	maestro: 'Maestro',
	accel: 'Accel',
	amex: 'American Express',
	cup: 'China Union Pay',
	diners: 'Diners Club',
	discover: 'Discover',
	jcb: 'JCB',
	maestro_usa: 'Maestro USA',
	mc: 'Mastercard',
	nyce: 'NYCE',
	pulse: 'Pulse',
	star: 'Star',
	visa: 'Visa'
};

module.exports = exports = defineComponent( {
	name: 'CreditCardIcons',

	props: {
		brands: {
			type: Array,
			default: () => SUPPORTED_BRANDS
		}
	},

	setup( props ) {
		const iconsToShow = computed( () => SUPPORTED_BRANDS
			.filter( ( brand ) => props.brands.includes( brand ) )
		);

		return { iconsToShow, ADYEN_CDN, BRAND_LABELS };
	}
} );
</script>
