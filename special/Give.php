<?php

namespace MediaWiki\Extension\DonationInterface\Special;

use GeoIp2\Database\Reader;
use MediaWiki\Extension\DonationInterface\PageTraits\SeedFromSessionTrait;
use Mediawiki\SpecialPage\SpecialPage;
use MediaWiki\SpecialPage\UnlistedSpecialPage;

/**
 * Splits traffic between Combowiki (Special:Donate) and the legacy
 * payments wiki flow (Special:GatewayChooser) so they can be A/B tested
 *
 * The share sent to ComboWiki is set with $wgDonationInterfaceComboWikiPercentage
 * (0-100). The bucket is derived from the session ID so a donor keeps seeing the
 * same flow on repeat visits. All query string parameters are passed through
 * untouched.
 */
class Give extends UnlistedSpecialPage {
	use SeedFromSessionTrait;

	public const COMBOWIKI_PAGE = 'Donate';
	public const PAYMENTS_WIKI_PAGE = 'GatewayChooser';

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
		return SpecialPage::getTitleFor( $this->chooseDestination() )->getLocalURL( $params );
	}

	protected function chooseDestination(): string {
		$percentage = (int)$this->getConfig()->get( 'DonationInterfaceComboWikiPercentage' );
		$percentage = max( 0, min( 100, $percentage ) );
		$bucket = $this->getRandomSeed() % 100;
		return $bucket < $percentage ? self::COMBOWIKI_PAGE : self::PAYMENTS_WIKI_PAGE;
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
}
