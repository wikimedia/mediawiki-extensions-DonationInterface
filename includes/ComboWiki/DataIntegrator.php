<?php
namespace MediaWiki\Extension\DonationInterface\ComboWiki;

use MediaWiki\Extension\DonationInterface\ComboWiki\Data\DonationDetails;
use MediaWiki\Request\WebRequest;
use Psr\Log\LoggerInterface;
use WhichBrowser\Parser;

/**
 * DataIntegrator
 *
 * This class is responsible for pulling all the data we need for ComboWiki
 * from the request and session and storing it in a DonationDetails object.
 *
 * @author lbarluzzi
 */
class DataIntegrator {

	// Using the same session key as the adapter to ensure values like the order_id
	// and contribution tracking are accessible in the adapter class
	public static string $DONATION_DETAILS_SESSION_KEY = 'Donor';

	public WebRequest $request;

	/**
	 * This is our data object with getters and setters for all the data we need.
	 * We store here the data we pull from the request and session, and the
	 * sources of the data (post, get, session, or null) in the $dataSources array.
	 *
	 * @var DonationDetails
	 */
	protected ?DonationDetails $donationDetails = null;

	/**
	 * TODO: Remove all the fieldNames we know we won't need for ComboWiki and add potential new ones
	 *
	 * fieldName should be the list of values we want to pull from the request and/or session
	 * currently is also the list of values we want to store in the DonationDetails object
	 * and in the DonationDetail object in the session.
	 *
	 * @var string[]
	 */
	protected static array $fieldNames = [
		'account_name',
		'account_number',
		'action',
		'amount',
		'amountGiven',
		'amountOther',
		'appeal',
		'authorization_id',
		'bank_account_type', // adyen ach bank account type: saving or checking
		'bank_check_digit',
		'bank_code',
		'bank_name',
		'bannerhistlog',
		'billing_email',
		'bin_hash',
		'branch_code',
		'browser',
		'browser_version',
		'card_scheme', // Gr4vy google pay: example VISA
		'card_suffix', // first 4 digits in card number
		'checksum',
		'city',
		'color_depth', // device fingerprinting
		'contact_hash', // deprecated in favor of 'checksum'
		'contact_id',
		'contribution_tracking_id', // TODO: Check why wasn't here in the list since we want to read it from session. Check the so-called computedFields
		'country',
		'country_code_bank',
		'currency',
		'customer_id', // venmo customer_id if post MC declined then remove from vault
		'cvv',
		'data_hash',
		'descriptor',
		'device_data', // needed for braintree venmo
		'direct_debit_text',
		'email',
		'employer',
		'employer_id',
		'encrypted_bank_account_number',
		'encrypted_bank_location_id',
		'encrypted_card_number',
		'encrypted_expiry_month',
		'encrypted_expiry_year',
		'encrypted_security_code',
		'expiration',
		'first_name',
		'first_name_phonetic',
		'fiscal_number',
		'frequency_interval',
		'frequency_unit',
		'full_name',
		'gateway',
		'gateway_session_id', // temporary ID for attempt used to retrieve customer info, e.g. venmo paymentContextId
		'iban',
		'initial_scheme_transaction_id',
		'ip_country',
		'issuer_id',
		'java_enabled', // device fingerprinting
		'landing_page', // previously concatenated into utm_source
		'last_name',
		'last_name_phonetic',
		'opt_in',
		'order_id',
		'os',
		'os_version',
		'payment_method',
		'payment_submethod',
		'payment_token',
		'pay_the_fee',
		'phone',
		'postal_code',
		'preSelect', // amount selection from emails
		'recipient_id',
		'recurring',
		'recurring_payment_token',
		'redirect',
		'referrer',
		'result_page',
		'screen_height', // device fingerprinting
		'screen_width', // device fingerprinting
		'server_ip',
		'sms_opt_in',
		'state_province',
		'street_address',
		'street_number', // for addresses in India
		'subscr_id',
		'supplemental_address_1',
		'time_zone_offset', // device fingerprinting
		'transaction_status',
		'transaction_type',
		'upi_id',
		'uselang',
		'user_ip',
		'user_name', // optional venmo name for their console
		'utm_campaign',
		'utm_medium',
		'utm_source',
		'variant',
		'wmf_campaign',
		'wmf_key',
		'wmf_medium',
		'wmf_source',
		'wmf_token',
	];

	protected static array $requestQueryFieldNames = [
		'amount',
		'amountOptions', // preset amounts from banners and emails, e.g. '2.75,5,10,22,33,63,643'
		'appeal',
		'bannerhistlog',
		'checksum',
		'city',
		'contact_id',
		'country',
		'currency',
		'email',
		'employer',
		'employer_id',
		'fbclid', // conversion parameter
		'first_name',
		'first_name_phonetic',
		'fiscal_number',
		'frequency_interval',
		'frequency_unit',
		'full_name',
		'gateway',
		'gclid', // conversion parameter
		'hpc', // the donor's highest previous contribution, from emails, picks the preset amounts
		'hpcCurrency', // the currency of hpc or mrc
		'hpcSet', // the named set of preset amounts that hpc picks from, e.g. 'FY2526_Annual'
		'minPlus', // '1' or 'true' raises the lowest preset amounts, from banners
		'last_name',
		'last_name_phonetic',
		'mrc', // the donor's most recent contribution, used when there is no hpc
		'opt_in',
		'order_id',
		'payment_method',
		'payment_submethod',
		'pay_the_fee',
		'preSelect',
		'phone',
		'rdt_cid', // conversion parameter
		'recurring',
		'state_province',
		'street_address',
		'street_number', // for addresses in India
		'transaction_status',
		'uselang',
		'wmf_campaign',
		'wmf_medium',
		'wmf_source',
		'variant',
		'wmf_token',
		'wmf_key'
	];

	protected static array $requestPostFieldNames = [
		'amount',
		'authorization_id',
		'bank_account_type', // adyen ach bank account type: saving or checking
		'bank_check_digit',
		'bank_code',
		'bank_name',
		'branch_code',
		'card_scheme', // Gr4vy google pay: example VISA
		'card_suffix', // first 4 digits in card number
		'city',
		'color_depth', // device fingerprinting
		'contact_hash', // deprecated in favor of 'checksum'
		'country',
		'currency',
		'cvv',
		'data_hash',
		'descriptor',
		'device_data', // needed for braintree venmo
		'direct_debit_text',
		'email',
		'employer',
		'employer_id',
		'encrypted_bank_account_number',
		'encrypted_bank_location_id',
		'encrypted_card_number',
		'encrypted_expiry_month',
		'encrypted_expiry_year',
		'encrypted_security_code',
		'expiration',
		'first_name',
		'first_name_phonetic',
		'fiscal_number',
		'frequency_interval',
		'frequency_unit',
		'full_name',
		'gateway',
		'iban',
		'initial_scheme_transaction_id',
		'issuer_id',
		'java_enabled', // device fingerprinting
		'last_name',
		'last_name_phonetic',
		'opt_in',
		'order_id',
		'payment_method',
		'payment_submethod',
		'payment_token',
		'phone',
		'postal_code',
		'processor_form',
		'recipient_id',
		'recurring',
		'recurring_payment_token',
		'redirect',
		'result_page',
		'screen_height', // device fingerprinting
		'screen_width', // device fingerprinting
		'sms_opt_in',
		'state_province',
		'street_address',
		'street_number', // for addresses in India
		'subscr_id',
		'supplemental_address_1',
		'time_zone_offset', // device fingerprinting
		'transaction_status',
		'transaction_type',
		'upi_id',
		'uselang',
	];

	/**
	 * Array listing all the field names that we never want to be populated from the session
	 * on a page load.
	 *
	 * @var array|string[]
	 */
	protected static array $neverRestoreFromSession = [
		'amount',
		'amountOptions',
		'country',
		'hpc', // the donor's highest previous contribution, from emails, picks the preset amounts
		'hpcCurrency', // the currency of hpc or mrc
		'hpcSet', // the named set of preset amounts that hpc picks from, e.g. 'FY2526_Annual'
		'minPlus', // '1' or 'true' raises the lowest preset amounts, from banners
		'mrc', // the donor's most recent contribution, used when there is no hpc
		'payment_method'
	];
	/**
	 * Maps raw field names to internal field names we want to use
	 * in the DonationDetails object.
	 *
	 *  Note: Browsers are stripping utm_* parameters, so we allow for a wmf_ version of each
	 *  one that we care about. Internally, we still refer to them all with the utm_ prefix.
	 *  Here we map the wmf_ versions to utm_ versions and drop the wmf_ values.
	 */
	private static array $internalNames = [
		'preSelect' => 'amount', // used in emails
		'uselang' => 'language',
		'wmf_campaign' => 'utm_campaign',
		'wmf_medium' => 'utm_medium',
		'wmf_source' => 'utm_source',
		'wmf_key' => 'utm_key',
	];

	/**
	 * Wrapper for overriding the default key name value got from the request
	 * to the key name we want to use in the DonationDetails object.
	 *
	 * @param string $currentName
	 * @return string
	 */
	private function getName( string $currentName ): string {
		return self::$internalNames[ $currentName ] ?? $currentName;
	}

	/**
	 * @param WebRequest $request
	 * @param LoggerInterface $logger
	 */
	public function __construct(
		WebRequest $request,
		protected readonly LoggerInterface $logger
	) {
		$this->request = $request;
	}

	/**
	 * Fills $donationDetails in place with donation data pulled from the request,
	 * then merges in any donation details stored in the session.
	 * @param DonationDetails $donationDetails instance for storing donation data details
	 * @param ?array $externalData An optional array of donation data that will,
	 * if present, circumvent the usual process of gathering the data from
	 * various places in the request. Defaults to null.
	 */
	public function populate( DonationDetails $donationDetails, ?array $externalData = null ): void {
		$this->donationDetails = $donationDetails;
		if ( is_array( $externalData ) ) {
			try {
				$this->donationDetails->setData( $externalData );
				// TODO: improve nested function call if possible with php 8.2 version support
				$this->donationDetails->setDataSources( array_fill_keys( array_keys( $externalData ), 'external' ) );
			} catch ( \Exception $e ) {
				$this->logger->error( __FUNCTION__ . ": Error setting 'external_data': " . $e->getMessage() );
			}
		} else {
			try {
				$this->setDataFromQueryParameters();
				$this->setDataFromPostParameters();
				$this->setUserIp();
				$this->setServerIp();
				$this->setReferrer();
				$this->setDataFromUserAgentHeader();
			} catch ( \Exception $e ) {
				$this->logger->error( __FUNCTION__ . ": Error harvesting values from request get/post/header: " . $e->getMessage() );
			}
		}
		try {
			$this->integrateDataFromSession();
		} catch ( \Exception $e ) {
			$this->logger->error( __FUNCTION__ . ": Error integrating data from session: " . $e->getMessage() );
		}
		$this->logger->info( __FUNCTION__ . ": Data harvested from request and session" );
	}

	protected function setDataFromQueryParameters(): void {
		$query_values = $this->request->getQueryValues();
		foreach ( self::$requestQueryFieldNames as $var ) {
			if ( isset( $query_values[ $var ] ) ) {
				$value_name = $this->getName( $var );
				$this->donationDetails->setValue( $value_name, $query_values[ $var ] );
				$this->donationDetails->setSource( $value_name, 'get' );
			}
		}
	}

	protected function setDataFromPostParameters(): void {
		$posted_values = json_decode( $this->request->getRawInput(), true );

		if ( !$posted_values ) {
			return;
		}

		foreach ( self::$requestPostFieldNames as $var ) {
			if ( isset( $posted_values[ $var ] ) ) {
				$this->donationDetails->setValue( $this->getName( $var ), $posted_values[ $var ] );
				$this->donationDetails->setSource( $var, 'post' );
			}
		}
	}

	protected function setUserIp(): void {
		try {
			$userIp = $this->request->getIP();
			if ( $userIp ) {
				$this->donationDetails->setValue( 'user_ip', $userIp );
				$this->donationDetails->setSource( 'user_ip', 'header' );
			}
		} catch ( \Exception $e ) {
			$this->logger->error( __FUNCTION__ . ": Error handling IP address: " . $e->getMessage() );
		}
	}

	protected function setServerIp(): void {
		$serverIp = $_SERVER['SERVER_ADDR'] ?? '127.0.0.1';
		$this->donationDetails->setValue( 'server_ip', $serverIp );
		$this->donationDetails->setSource( 'server_ip', 'header' );
	}

	protected function setReferrer(): void {
		$parts = parse_url( $this->request->getHeader( 'referer' ) );
		$host = $parts['host'] ?? '';
		$path = $parts['path'] ?? '';
		$referer = $host . $path;
		$this->donationDetails->setValue( 'referrer', $referer );
		$this->donationDetails->setSource( 'referrer', 'header' );
	}

	/**
	 * Set browser and OS data from the user agent header.
	 * Note: this parser returns info about the browser, os, engine, and device.
	 */
	protected function setDataFromUserAgentHeader(): void {
		$headers = $this->request->getAllHeaders();
		$parser = new Parser( $headers );

		$browser = $parser->browser->getName();
		$browserVersion = preg_replace( '/[^0-9].*/', '', $parser->browser->getVersion() );
		$os = $parser->os->getName();
		$osVersion = preg_replace( '/[^0-9].*/', '', $parser->os->getVersion() );

		$this->donationDetails->setValue( 'browser', $browser );
		$this->donationDetails->setSource( 'browser', 'header' );
		$this->donationDetails->setValue( 'browser_version', $browserVersion );
		$this->donationDetails->setSource( 'browser_version', 'header' );
		$this->donationDetails->setValue( 'os', $os );
		$this->donationDetails->setSource( 'os', 'header' );
		$this->donationDetails->setValue( 'os_version', $osVersion );
		$this->donationDetails->setSource( 'os_version', 'header' );
	}

	/**
	 * Check for session data to integrate the donation data in $this->data.
	 * We do write values from the session to $this->donationDetails->data only in two conditions;
	 * if the value is not already set or if the value is explicitly meant to be overwritten
	 * by session data (see $overwrite array below).
	 */
	protected function integrateDataFromSession(): void {
		$donorData = $this->request->getSessionData( self::$DONATION_DETAILS_SESSION_KEY );
		if ( $donorData === null ) {
			return;
		}
		// fields that overwrite values pulled from other sources
		// if the session has these values, we set them
		$overwrite = [ 'referrer', 'contribution_tracking_id' ];

		$query_values = $this->request->getQueryValues();
		$post_values = json_decode( $this->request->getRawInput(), true ) ?: [];

		foreach ( $donorData as $key => $val ) {
			// Skip restoring fields that should fall back to geolocation when not explicitly provided
			if ( in_array( $key, self::$neverRestoreFromSession ) ) {
				// Only use session value if it was explicitly provided in current request
				if ( !isset( $query_values[ $key ] ) && !isset( $post_values[ $key ] ) ) {
					continue;
				}
			}

			if ( in_array( $key, $overwrite ) ) {
				$this->donationDetails->setValue( $key, trim( (string)$val ) );
				$this->donationDetails->setSource( $key, 'session' );
			} else {
				if ( !$this->donationDetails->isValueSet( $key ) ) {
					// TODO: casting to str is copied from DonationData; should we do it in DataNormalizer?
					$this->donationDetails->setValue( $key, trim( (string)$val ) );
					$this->donationDetails->setSource( $key, 'session' );
				}
			}
		}
	}
}
