'use strict';

const { defineConfig, globalIgnores } = require( 'eslint/config' );
const vue = require( 'eslint-plugin-vue' );
const wikimedia = require( 'eslint-config-wikimedia/flat' );

module.exports = defineConfig( [
	globalIgnores( [
		// Build
		'vendor/',
		'docs/',

		// Third-party libraries
		'resources/lib/',
		'modules/js/lightgallery.js',
		'modules/js/lg-hash.js',
		'modules/js/mailcheck.js',

		// Language files written automatically by TranslateWiki
		'**/i18n/**/*.json',
		'!**/i18n/**/en.json',
		'!**/i18n/**/qqq.json'
	] ),

	{
		extends: [ wikimedia( 'client', 'jquery', 'mediawiki' ) ],
		languageOptions: {
			globals: {
				mediaWiki: 'readonly',
				jQuery: 'readonly'
			}
		},
		rules: {
			camelcase: 'off',
			'comma-spacing': 'off',
			indent: 'off',
			'max-len': 'off',
			'no-alert': 'off',
			'no-jquery/no-animate-toggle': 'off',
			'no-jquery/no-each-util': 'off',
			'no-jquery/no-event-shorthand': 'off',
			'no-jquery/no-global-selector': 'off',
			'no-jquery/no-map-util': 'off',
			'no-jquery/no-slide': 'off',
			'no-jquery/no-trim': 'off',
			'no-multi-spaces': 'off',
			'no-unused-vars': 'off',
			'no-use-before-define': 'off',
			'no-useless-escape': 'off',
			'spaced-comment': 'off',
			'wrap-iife': 'off',
			'vue/no-v-html': 'off',
			'no-console': 'warn',
			'no-jquery/no-constructor-attributes': 'warn',
			'no-jquery/no-parse-html-literal': 'warn',
			'no-jquery/no-sizzle': 'warn',
			'no-redeclare': 'warn',
			'no-shadow': 'warn',
			'prefer-regex-literals': 'warn',
			'mediawiki/msg-doc': 'warn',
			'no-var': 'warn',
			'prefer-const': 'warn',
			'no-jquery/no-done-fail': 'warn',
			'no-jquery/no-jquery-ui': 'warn',
			'mediawiki/no-cookie': 'warn'
		},
		settings: {
			'es-x': { allowTestedProperty: true }
		}
	},

	// Gruntfile.js runs in Node.js
	{
		files: [ 'Gruntfile.js' ],
		extends: [ wikimedia( 'server' ) ]
	},

	{
		files: [
			'modules/ext.donationInterface.comboWiki/**/*.{js,vue}',
			'modules/ext.donationInterface.donorPortal/**/*.{js,vue}'
		],
		// The vue/ rules below also apply to .js files
		plugins: { vue },
		rules: {
			'no-unused-vars': 'warn',
			'no-console': 'off',
			indent: [ 'error', 'tab' ],
			'vue/script-indent': [ 'error', 'tab' ],
			'vue/html-indent': [ 'error', 'tab' ]
		}
	},

	{
		files: [ '**/*.vue' ],
		extends: [ vue.configs[ 'flat/strongly-recommended' ] ],
		languageOptions: {
			ecmaVersion: 2021
		},
		rules: {
			'vue/no-undef-components': [ 'error', {
				ignorePatterns: [ 'apple-pay-button', 'paypal-button', 'sms-optin' ]
			} ]
		}
	}
] );
