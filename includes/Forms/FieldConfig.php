<?php

namespace MediaWiki\Extension\DonationInterface\Forms;

use Subdivisions;

class FieldConfig {

	public function __construct( protected readonly array $adapterConfig ) {
	}

	/**
	 * Build list of form fields
	 * @param string $country
	 * @param string|null $paymentMethod
	 * @param string|null $paymentSubmethod
	 * @return array of field names
	 */
	public function getFormFields(
		string $country, ?string $paymentMethod = null, ?string $paymentSubmethod = null
	): array {
		$fields = [];
		$fieldsConfig = [];

		// Add any country-specific required fields
		if (
			isset( $this->adapterConfig['country_fields'] ) &&
			$country
		) {
			if ( isset( $this->adapterConfig['country_fields'][$country] ) ) {
				$fieldsConfig = $this->adapterConfig['country_fields'][$country];
			}
		}

		$methodConfig = $this->adapterConfig['payment_methods'] ?? [];
		$submethodConfig = $this->adapterConfig['payment_submethods'] ?? [];

		if ( $paymentMethod && !empty( $methodConfig[$paymentMethod] ) ) {
			if ( isset( $methodConfig[$paymentMethod]['validation'] ) ) {
				$fieldsConfig = $methodConfig[$paymentMethod]['validation'] + $fieldsConfig;
			}
		}

		if (
			$paymentSubmethod &&
			!empty( $submethodConfig[$paymentSubmethod] ) &&
			!self::isThirdPartyFormPaymentMethod( $paymentMethod )
		) {
			if ( isset( $submethodConfig[$paymentSubmethod]['validation'] ) ) {
				// Submethod validation can override method validation
				$fieldsConfig = $submethodConfig[$paymentSubmethod]['validation'] + $fieldsConfig;
			}
		}

		foreach ( $fieldsConfig as $fieldName => $requirementFlag ) {
			if ( $requirementFlag === false ) {
				// TODO: address => false should override all the address components
				// that may have been set to true at a higher level
				continue;
			}

			switch ( $fieldName ) {
				case 'address':
					$field = [
						'street_address' => $requirementFlag,
						'city' => $requirementFlag,
						'country' => $requirementFlag,
						'postal_code' => $requirementFlag,
					];
					if ( $country && Subdivisions::getByCountry( $country ) ) {
						$field['state_province'] = $requirementFlag;
					}
					break;
				case 'name':
					$field = [
						'first_name' => $requirementFlag,
						'last_name'  => $requirementFlag
					];
					break;
				default:
					$field = [ $fieldName => $requirementFlag ];
					break;
			}
			$fields = array_merge( $fields, $field );
		}

		return $fields;
	}

	/**
	 * @param string $country
	 * @param string|null $paymentMethod
	 * @param string|null $paymentSubmethod
	 * @return array
	 */
	public function getRequiredFields(
		string $country, ?string $paymentMethod = null, ?string $paymentSubmethod = null
	): array {
		$allFields = $this->getFormFields( $country, $paymentMethod, $paymentSubmethod );
		$requiredFields = array_filter( $allFields, static function ( $val ) {
			return $val === true;
		} );

		return array_keys( $requiredFields );
	}

	/**
	 * Determines whether to ignore any validation set at the submethod level
	 * @param string|null $paymentMethod
	 * @return bool
	 */
	public static function isThirdPartyFormPaymentMethod( ?string $paymentMethod ): bool {
		return in_array( $paymentMethod, [ 'google', 'apple', 'venmo', 'paypal', 'amazon' ] );
	}

	/**
	 * @param string $country
	 * @param string|null $paymentMethod
	 * @param string|null $paymentSubmethod
	 * @return array
	 */
	public function getClientSideValidationRules(
		string $country, ?string $paymentMethod = null, ?string $paymentSubmethod = null
	): array {
		// Start with the server required field validations.
		$requiredRules = [];
		foreach ( $this->getRequiredFields( $country, $paymentMethod, $paymentSubmethod ) as $field ) {
			$key = 'donate_interface-error-msg-' . $field;
			$requiredRules[$field] = [
				[
					'required' => true,
					'messageKey' => $key,
				]
			];
		}

		$transformerRules = [];
		foreach ( $this->adapterConfig['transformers'] ?? [] as $transformerClass ) {
			if ( is_a( $transformerClass, 'ClientSideValidationHelper', true ) ) {
				$transformer = new $transformerClass();
				$transformer->getClientSideValidation(
					[ 'country' => $country ],
					$transformerRules
				);
			}
		}
		return array_merge_recursive( $requiredRules, $transformerRules );
	}
}
