<?php

namespace MediaWiki\Extension\DonationInterface\Special;

use GeoIp2\Database\Reader;
use MediaWiki\Extension\DonationInterface\PageTraits\SeedFromSessionTrait;
use Mediawiki\SpecialPage\SpecialPage;
use MediaWiki\SpecialPage\UnlistedSpecialPage;

/**
 * Splits traffic between Combowiki (Special:Donate) and the legacy
 * flow (donatewiki or Special:GatewayChooser) so they can be A/B tested.
 *
 * Also redirects CH / DE traffic to the chapter-specific fundraising pages.
 *
 * The share sent to ComboWiki is set with $wgDonationInterfaceComboWikiPercentage
 * (0-100). The bucket is derived from the session ID so a donor keeps seeing the
 * same flow on repeat visits. All query string parameters are passed through
 * untouched, except for country which is overwritten if invalid and we can
 * find a better value via GeoIP.
 */
class Give extends UnlistedSpecialPage {
	use SeedFromSessionTrait;

	public const COMBOWIKI_PAGE = 'Donate';
	public const PAYMENTS_WIKI_PAGE = 'GatewayChooser';
	public const REQUIRED_PARAMS_FOR_PAYMENTS = [
		'amount',
		'country',
		'currency',
		'payment_method'
	];

	public function __construct() {
		parent::__construct( 'Give' );
	}

	/** @inheritDoc */
	public function execute( $subPage ) {
		$this->getOutput()->redirect( $this->getRedirectUrl() );
	}

	public function getRedirectUrl(): string {
		$params = $this->getRequest()->getQueryValues();
		$country = $this->getCountry( $params );
		$chapterRedirects = $this->getConfig()->get( 'DonationInterfaceChapterRedirects' );
		if ( array_key_exists( $country, $chapterRedirects ) ) {
			return $chapterRedirects[ $country ];
		}
		unset( $params['title'] );
		if ( $country !== '' ) {
			$params['country'] = $country;
		}
		return $this->chooseDestination( $params );
	}

	protected function chooseDestination( array $params ): string {
		$config = $this->getConfig();
		$percentage = (int)$config->get( 'DonationInterfaceComboWikiPercentage' );
		$percentage = max( 0, min( 100, $percentage ) );
		$bucket = $this->getRandomSeed() % 100;
		if ( $bucket < $percentage ) {
			return SpecialPage::getTitleFor( self::COMBOWIKI_PAGE )->getLocalURL( $params );
		}
		if ( $this->hasRequiredParametersForPayments( $params ) ) {
			return SpecialPage::getTitleFor( self::PAYMENTS_WIKI_PAGE )->getLocalURL( $params );
		}
		$newDonationURL = $config->get( 'DonationInterfaceNewDonationURL' );
		$newDonationURL .= '/w/index.php';
		$params['title'] = 'Special:LandingPage';
		return $newDonationURL . '?' . http_build_query( $params );
	}

	protected function getCountry( array $params ): string {
		if ( isset( $params['country'] ) && \CountryValidation::isValidIsoCode( $params['country'] ) ) {
			return $params['country'];
		}
		$ipAddress = $this->getRequest()->getIP();
		try {
			$dbPath = $this->getConfig()->get( 'DonationInterfaceGeoIpDbPath' );
			$reader = new Reader( $dbPath );
			return $reader->country( $ipAddress )->country->isoCode;
		} catch ( \Exception ) {
			return '';
		}
	}

	protected function hasRequiredParametersForPayments( array $params ): bool {
		$requiredParamCount = count( self::REQUIRED_PARAMS_FOR_PAYMENTS );
		$requiredParamsPresent = array_intersect( array_keys( $params ), self::REQUIRED_PARAMS_FOR_PAYMENTS );
		return ( count( $requiredParamsPresent ) === $requiredParamCount );
	}
}
