<template>
	<span v-if="iconsToShow.length" class="combo-wiki__cc-icons">
		<template v-for="brand in iconsToShow" :key="brand">
			<svg
				v-if="brand === 'visa'"
				class="combo-wiki__cc-icon"
				xmlns="http://www.w3.org/2000/svg"
				aria-hidden="true"
				width="38"
				height="24"
				viewBox="0 0 200 120"
			>
				<title>Visa</title>
				<path fill="#1434CB" d="M81.37 35.88 61.1 84.24H47.88l-9.97-38.59c-.61-2.38-1.14-3.25-2.98-4.25-3-1.63-7.97-3.16-12.34-4.11l.3-1.4h21.28c2.72 0 5.16 1.8 5.77 4.92l5.27 27.99 13.02-32.92h13.14Zm51.82 32.57c.05-12.76-17.65-13.46-17.53-19.16.04-1.74 1.69-3.58 5.3-4.05a23.6 23.6 0 0 1 12.34 2.16l2.2-10.26A33.61 33.61 0 0 0 123.8 35c-12.37 0-21.07 6.57-21.15 15.99-.08 6.96 6.21 10.84 10.95 13.16 4.88 2.37 6.52 3.89 6.5 6-.04 3.25-3.89 4.68-7.5 4.74-6.28.1-9.93-1.7-12.84-3.05L97.5 82.43c2.92 1.34 8.31 2.51 13.9 2.57 13.15 0 21.75-6.5 21.79-16.55Zm32.65 15.8h11.57l-10.1-48.37h-10.68a5.7 5.7 0 0 0-5.32 3.55l-18.78 44.81h13.14l2.6-7.22h16.06l1.5 7.22ZM151.88 67.1l6.59-18.16 3.78 18.16h-10.37ZM99.25 35.88 88.9 84.24H76.4l10.34-48.36h12.5Z" />
			</svg>

			<svg
				v-if="brand === 'mc'"
				class="combo-wiki__cc-icon"
				xmlns="http://www.w3.org/2000/svg"
				aria-hidden="true"
				width="38"
				height="24"
				viewBox="0 0 200 120"
			>
				<title>Mastercard</title>
				<path fill="#FF5F00" d="M118.13 27.38H81.9V92.6h36.23V27.38Z" />
				<path fill="#EB001B" d="M84.2 59.99a41.77 41.77 0 0 1 15.76-32.6 41.35 41.35 0 0 0-58.2 7.02A41.51 41.51 0 0 0 48.9 92.6a41.23 41.23 0 0 0 51.17 0A41.53 41.53 0 0 1 84.2 59.99Z" />
				<path fill="#F79E1B" d="M167 59.99a41.42 41.42 0 0 1-41.4 41.48 40.93 40.93 0 0 1-25.53-8.87 41.6 41.6 0 0 0 6.9-58.3 43.51 43.51 0 0 0-6.9-6.92 41.2 41.2 0 0 1 58.08 7.03A41.1 41.1 0 0 1 167.01 60Z" />
			</svg>

			<svg
				v-if="brand === 'amex'"
				class="combo-wiki__cc-icon"
				aria-hidden="true"
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 58.6 37.5"
				width="38"
				height="24"
			>
				<title>American Express</title>
				<rect
					y="4"
					width="58.6"
					height="30"
					fill="#fff"
				/>
				<path fill="#0071ce" d="M 53.7 33.4 L 51.1 30.5 L 48.4 33.4 L 43.1 33.4 L 31.7 33.4 L 31.7 19.9 L 26.4 19.9 L 33 4.8 L 39.4 4.8 L 41.7 10 L 41.7 4.8 L 49.7 4.8 L 51.1 8.7 L 52.5 4.8 L 58.6 4.8 L 58.6 2.5 C 58.6 1.1 57.5 0 56.1 0 L 2.5 0 C 1.1 0 0 1.1 0 2.5 L 0 35 C 0 36.4 1.1 37.5 2.5 37.5 L 56.1 37.5 C 57.5 37.5 58.6 36.4 58.6 35 L 58.6 33.4 L 53.7 33.4 Z" />
				<polygon fill="#0071ce" points="54.4 31.8 58.6 31.8 53.1 25.9 58.6 20.1 54.5 20.1 51 23.9 47.6 20.1 43.4 20.1 49 26 43.4 31.8 47.5 31.8 51 28 54.4 31.8" />
				<polygon fill="#0071ce" points="36.7 29.1 36.7 27.3 43.3 27.3 43.3 24.6 36.7 24.6 36.7 22.8 43.4 22.8 43.4 20.1 33.5 20.1 33.5 31.8 43.4 31.8 43.4 29.1 36.7 29.1" />
				<polygon fill="#0071ce" points="55.5 18.4 58.5 18.4 58.5 6.6 53.7 6.7 51.1 14 48.4 6.7 43.4 6.7 43.4 18.4 46.6 18.4 46.6 10.2 49.6 18.4 52.4 18.4 55.5 10.2 55.5 18.4" />
				<path fill="#0071ce" d="M 38.3 6.7 L 34.2 6.7 L 29 18.4 L 32.5 18.4 L 33.5 16.1 L 38.9 16.1 L 39.9 18.4 L 43.5 18.4 L 38.3 6.7 Z M 34.6 13.4 L 36.2 9.6 L 37.8 13.4 L 34.6 13.4 Z" />
				<polygon fill="#0071ce" points="55.7 25.6 58.6 28.8 58.6 22.4 55.7 25.6" />
			</svg>

			<svg
				v-if="brand === 'jcb'"
				class="combo-wiki__cc-icon"
				xmlns="http://www.w3.org/2000/svg"
				aria-hidden="true"
				width="38"
				height="24"
				viewBox="0 0 200 120"
			>
				<title>JCB</title>
				<path fill="url(#jcb-a)" d="M130.4 69.6h8.7c.2 0 .8-.1 1.1-.1 1.6-.3 3.1-1.8 3.1-3.9 0-2-1.4-3.5-3.1-3.9-.2-.1-.7-.1-1.1-.1h-8.7v8Z" />
				<path fill="url(#jcb-b)" d="M142.1 53.7c0-2-1.4-3.3-3.1-3.5-.2 0-.6-.1-.8-.1h-7.8v7.3h7.8c.2 0 .7 0 .8-.1 1.7-.3 3.1-1.7 3.1-3.6Z" />
				<path fill="url(#jcb-c)" d="M138.1 15c-8.2 0-15 6.7-15 15v15.6h21.2c.5 0 1.1 0 1.5.1 4.8.2 8.3 2.7 8.3 7 0 3.4-2.4 6.3-6.8 6.8v.2c4.9.3 8.6 3 8.6 7.3 0 4.5-4.1 7.5-9.6 7.5H123V105h22c8.2 0 15-6.7 15-15V15h-21.9Z" />
				<path fill="url(#jcb-d)" d="M96.6 15c-8.2 0-15 6.7-15 15v19.6c3.8-3.2 10.4-5.3 21-4.8 5.7.2 11.8 1.8 11.8 1.8V53c-3.1-1.6-6.7-3-11.4-3.3-8.1-.6-12.9 3.4-12.9 10.3 0 7 4.9 11 12.9 10.3 4.7-.3 8.3-1.8 11.4-3.3v6.3s-6 1.6-11.8 1.8c-10.6.5-17.2-1.6-21-4.8V105h22c8.2 0 15-6.7 15-15V15h-22Z" />
				<path fill="url(#jcb-e)" d="M55.1 15c-8.2 0-15 6.7-15 15v37c4.2 2.1 8.6 3.4 12.9 3.4 5.2 0 8-3.1 8-7.4V45.5h12.9v17.4c0 6.8-4.2 12.3-18.5 12.3-8.7 0-15.4-1.9-15.4-1.9v31.6h22c8.2 0 15-6.7 15-15V15H55.1Z" />
				<defs>
					<linearGradient
						id="jcb-a"
						x1="123.04"
						x2="160.1"
						y1="65.69"
						y2="65.69"
						gradientUnits="userSpaceOnUse"
					><stop stop-color="#007940" /><stop offset=".23" stop-color="#00873F" /><stop offset=".74" stop-color="#40A737" /><stop offset="1" stop-color="#5CB531" /></linearGradient>
					<linearGradient
						id="jcb-b"
						x1="123.04"
						x2="160.1"
						y1="53.66"
						y2="53.66"
						gradientUnits="userSpaceOnUse"
					><stop stop-color="#007940" /><stop offset=".23" stop-color="#00873F" /><stop offset=".74" stop-color="#40A737" /><stop offset="1" stop-color="#5CB531" /></linearGradient>
					<linearGradient
						id="jcb-c"
						x1="123.04"
						x2="160.07"
						y1="59.96"
						y2="59.96"
						gradientUnits="userSpaceOnUse"
					><stop stop-color="#007940" /><stop offset=".23" stop-color="#00873F" /><stop offset=".74" stop-color="#40A737" /><stop offset="1" stop-color="#5CB531" /></linearGradient>
					<linearGradient
						id="jcb-d"
						x1="81.36"
						x2="117.91"
						y1="60"
						y2="60"
						gradientUnits="userSpaceOnUse"
					><stop stop-color="#6C2C2F" /><stop offset=".17" stop-color="#882730" /><stop offset=".57" stop-color="#BE1833" /><stop offset=".86" stop-color="#DC0436" /><stop offset="1" stop-color="#E60039" /></linearGradient>
					<linearGradient
						id="jcb-e"
						x1="40.07"
						x2="77.7"
						y1="59.92"
						y2="59.92"
						gradientUnits="userSpaceOnUse"
					><stop stop-color="#1F286F" /><stop offset=".47" stop-color="#004E94" /><stop offset=".83" stop-color="#0066B1" /><stop offset="1" stop-color="#006FBC" /></linearGradient>
				</defs>
			</svg>

			<svg
				v-if="brand === 'discover'"
				class="combo-wiki__cc-icon"
				xmlns="http://www.w3.org/2000/svg"
				aria-hidden="true"
				width="38"
				height="24"
				viewBox="0 0 200 120"
			>
				<title>Discover</title>
				<path fill="#fff" d="M8.06 6.18v107.64a4.13 4.13 0 0 0 4.13 4.12h114.5A58 58 0 0 0 184.76 60 58 58 0 0 0 126.7 2.06H12.2a4.13 4.13 0 0 0-4.14 4.12Z" />
				<path fill="#231F20" d="M27.84 66.14c-1.57 1.4-3.6 2.02-6.82 2.02h-1.34V51.3h1.34c3.22 0 5.17.58 6.82 2.06a8.57 8.57 0 0 1 2.76 6.35c0 2.45-1.04 4.9-2.76 6.43Zm-5.82-19.16H14.7v25.5h7.28c3.87 0 6.66-.9 9.12-2.94a12.78 12.78 0 0 0 4.63-9.8c0-7.52-5.63-12.76-13.71-12.76ZM38.03 72.48H43v-25.5h-4.98v25.5ZM55.2 56.77c-3-1.11-3.87-1.84-3.87-3.22 0-1.6 1.56-2.82 3.7-2.82 1.5 0 2.73.61 4.03 2.06l2.6-3.4a11.2 11.2 0 0 0-7.5-2.83c-4.52 0-7.97 3.13-7.97 7.3 0 3.52 1.6 5.32 6.29 7 1.95.69 2.94 1.14 3.44 1.45 1 .65 1.5 1.57 1.5 2.64 0 2.06-1.65 3.6-3.88 3.6a5.9 5.9 0 0 1-5.43-3.4l-3.22 3.09c2.3 3.36 5.05 4.85 8.84 4.85 5.18 0 8.81-3.43 8.81-8.37 0-4.05-1.68-5.89-7.35-7.95ZM64.12 59.75c0 7.5 5.9 13.3 13.48 13.3 2.15 0 3.98-.42 6.25-1.48v-5.86c-2 2-3.76 2.8-6.02 2.8-5.02 0-8.58-3.64-8.58-8.8 0-4.9 3.68-8.76 8.35-8.76 2.38 0 4.18.85 6.25 2.87v-5.85a12.73 12.73 0 0 0-6.13-1.56c-7.55 0-13.6 5.92-13.6 13.34ZM123.36 64.1l-6.81-17.12h-5.45l10.84 26.16h2.69l11.03-26.16h-5.4l-6.9 17.13ZM137.92 72.48h14.13v-4.32h-9.15v-6.88h8.81v-4.32h-8.81V51.3h9.15v-4.32h-14.13v25.5ZM161.78 58.72h-1.45V51h1.53c3.1 0 4.8 1.3 4.8 3.78 0 2.56-1.7 3.94-4.88 3.94Zm10-4.21c0-4.78-3.3-7.53-9.04-7.53h-7.39v25.5h4.98V62.24h.65l6.9 10.24H174l-8.05-10.74c3.76-.77 5.82-3.33 5.82-7.23ZM174.8 48.62h-.09v-.58h.1c.27 0 .4.1.4.28 0 .2-.13.3-.4.3Zm.96-.3c0-.45-.31-.7-.86-.7h-.72v2.25h.53V49l.64.87h.65l-.74-.93c.32-.08.5-.31.5-.62Z" />
				<path fill="#231F20" d="M175 50.36c-.86 0-1.56-.72-1.56-1.61 0-.9.7-1.61 1.56-1.61.86 0 1.56.73 1.56 1.6 0 .9-.7 1.62-1.56 1.62Zm0-3.58a1.96 1.96 0 0 0 0 3.92 1.96 1.96 0 0 0 0-3.92Z" />
				<path fill="#F36719" d="M112.52 59.7c0 7.46-6.05 13.5-13.53 13.5a13.52 13.52 0 0 1-13.53-13.5c0-7.46 6.06-13.5 13.53-13.5 7.48 0 13.53 6.04 13.53 13.5Z" />
				<path fill="#F36719" d="M184.75 60a58 58 0 0 1-58.05 57.94H12.2a4.13 4.13 0 0 1-4.14-4.12V6.18a4.13 4.13 0 0 1 4.13-4.12h114.5A58 58 0 0 1 184.76 60Zm3.06-60H12.19A6.19 6.19 0 0 0 6 6.18v107.64a6.18 6.18 0 0 0 6.2 6.18h175.6c3.43 0 6.2-2.77 6.2-6.18V6.18A6.19 6.19 0 0 0 187.8 0Z" />
			</svg>
		</template>
	</span>
</template>

<script>
const { defineComponent, computed } = require( 'vue' );

// Display order and icon keys we have SVGs for
const SUPPORTED_BRANDS = [ 'mc', 'amex', 'visa', 'jcb', 'discover' ];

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
			.slice( 0, 5 )
		);

		return { iconsToShow };
	}
} );
</script>
