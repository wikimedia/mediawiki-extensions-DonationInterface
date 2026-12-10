<?php

use LightnCandy\LightnCandy;
use MediaWiki\Context\RequestContext;
use MediaWiki\Message\Message;
use Wikimedia\Message\MessageParam;
use Wikimedia\Message\MessageSpecifier;

class EmailForm {

	/**
	 * @var string
	 */
	protected $process;

	const EXTENSION = '.html.mustache';

	/**
	 * @var array
	 */
	protected $params;

	public function __construct( string $process, array $params = [] ) {
		$this->process = $process;
		$this->params = $params;
	}

	/**
	 * Return the rendered HTML form, using template parameters from the gateway object
	 *
	 * @return string
	 * @throws RuntimeException
	 */
	public function getForm() {
		$options = [
			'helpers' => [
				'l10n' => 'EmailForm::l10n',
				'dateFormatter' => 'EmailForm::dateFormatter',
				'amountFormatter' => 'EmailForm::amountFormatter',
			],
			'basedir' => __DIR__ . '/templates/',
			'fileext' => self::EXTENSION,
			'options' => LightnCandy::FLAG_RUNTIMEPARTIAL,
		];

		foreach ( [
			'emailPreferencesHeader', 'emailPreferencesFooter', 'requestNewChecksumLink'
		] as $partial ) {
			$options['partials'][$partial] = rtrim( file_get_contents( $options['basedir'] . $partial .
				$options['fileext'] ), "\r\n" );
		}

		if ( empty( $this->params['variant'] ) ) {
			$variant = '';
		} else {
			$variant = '_' . $this->params['variant'];
		}
		$fileName = $this->process . $variant . self::EXTENSION;
		$templatePath = $options['basedir'] . $fileName;
		if ( !file_exists( $templatePath ) && $variant !== '' ) {
			// Fall back to non-variant version if the variant doesn't exist
			$fileName = $this->process . self::EXTENSION;
			$templatePath = $options['basedir'] . $fileName;
		}
		$templateParams = $this->getTemplateParams();

		return MustacheHelper::render( $templatePath, $templateParams, $options );
	}

	/**
	 * @param string|string[]|MessageSpecifier $key
	 * @param MessageParam|MessageSpecifier|string|int|float|list<MessageParam|MessageSpecifier|string|int|float> ...$params
	 */
	public static function l10n( $key, ...$params ): string {
		// Params can hold request data: HTML-escape them and do not expand them as wikitext.
		// Keep numbers raw so that {{PLURAL}} works.
		$params = array_map(
			static fn ( $param ) => is_numeric( $param )
				? $param
				: Message::plaintextParam( htmlspecialchars( (string)$param, ENT_QUOTES ) ),
			MustacheHelper::filterMessageParams( $params )
		);
		return wfMessage( $key, ...$params )->text();
	}

	public static function dateFormatter( string $dateString, string $locale = 'en_US' ): string {
		if ( class_exists( IntlDateFormatter::class ) ) {
			$timestamp = strtotime( $dateString );
			$formatter = new IntlDateFormatter( $locale, IntlDateFormatter::LONG, IntlDateFormatter::NONE );
			return $formatter->format( $timestamp );
		}
		$date = ( new DateTime( $dateString ) )->format( 'F jS, Y' );
		return $date;
	}

	public static function amountFormatter( float $amount, string $locale, string $currency ): string {
		return Amount::format(
			$amount,
			$currency,
			$locale
		);
	}

	protected function getValidParams(): array {
		return [
			'campaign',
			'checksum',
			'contact_id',
			'countries',
			'currency',
			'dontSendEmail',
			'email',
			'first_name',
			'isSnoozed',
			'language',
			'languages',
			'locale',
			'maximum',
			'medium',
			'new_amount_formatted',
			'next_sched_contribution_date',
			'next_sched_contribution_date_formatted',
			'recur_amount',
			'recur_amount_formatted',
			'recurringOptions',
			'salutation_name',
			'sendEmail',
			'snoozeDateFormatted',
			'snoozeDays',
			'source',
			'token',
			'variant',
			'verifyEmailSent'
		];
	}

	protected function getTemplateParams(): array {
		global $wgDonationInterfaceEmailFormHelpEmail, $wgDonationInterfaceRecurringDonateURL;

		$templateParams = [];

		foreach ( $this->getValidParams() as $paramName ) {
			if ( isset( $this->params[$paramName] ) ) {
				$templateParams[$paramName] = $this->params[$paramName];
			}
		}

		$context = RequestContext::getMain();

		if ( !isset( $templateParams['token'] ) ) {
			$session = $context->getRequest()->getSession();
			$templateParams['token'] = $session->getToken()->toString();
			$session->persist();
		}

		$templatePath = $context->getConfig()->get( 'ScriptPath' ) .
			'/extensions/DonationInterface/email_forms/templates';
		$languageCode = $context->getLanguage()->getCode();

		$templateParams += [
			'uselang' => $languageCode,
			'template_path' => $templatePath,
			'help_email' => $wgDonationInterfaceEmailFormHelpEmail,
			'recurring_donation_url' => $wgDonationInterfaceRecurringDonateURL,
			'policy_url' => $this->getPolicyUrl( $languageCode ),
		];
		try {
			$templateParams['action'] = $context->getRequest()->getFullRequestURL();
		} catch ( Exception ) {
			// Suppress exception when request URL is not set
		}
		return $templateParams;
	}

	protected function getPolicyUrl( string $languageCode ): string {
		global $wgDonationInterfacePolicyURL;

		// $wgDonationInterfacePolicyURL has $language and $country variables
		// to replace. We know language but not country.
		$policyUrl = str_replace(
			'$country',
			'',
			$wgDonationInterfacePolicyURL
		);

		$policyUrl = str_replace(
			'$language',
			$languageCode,
			$policyUrl
		);
		return $policyUrl;
	}
}
