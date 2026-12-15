<?php

namespace MediaWiki\Extension\DonationInterface\ComboWiki;

use MediaWiki\Config\Config;
use MediaWiki\Deferred\DeferredUpdates;
use MediaWiki\Extension\DonationInterface\ComboWiki\Data\DonationDetails;
use MediaWiki\Request\WebRequest;
use Psr\Log\LoggerInterface;
use SmashPig\Core\DataStores\QueueWrapper;
use SmashPig\Core\SequenceGenerators;

class ContributionTrackingHelper {
	private string $generatorName = 'contribution-tracking';
	private string $queueName = 'contribution-tracking';

	/**
	 * @var string Key used to store the contribution tracking ID in the DonationDetails object and in the session
	 */
	public static string $contributionTrackingIdKey = 'contribution_tracking_id';
	/**
	 * @var string Key used to store the hash of the current tracking data in the session
	 */
	public string $hashKey = 'ct_hash';

	private WebRequest $request;

	protected ?Config $config = null;
	protected ?DonationDetails $donationDetails = null;

	/**
	 * @var string Once defined, store value here for easy access
	 */
	protected string $contributionTrackingId = "";

	protected static array $contributionTrackingFieldNames = [
		'amount',
		'appeal',
		'app_install_id',
		'browser',
		'browser_version',
		'country',
		'currency',
		'gateway',
		'landing_page',
		'language',
		'os',
		'os_version',
		'payment_method',
		'payment_submethod',
		'referrer',
		'ts',
		'utm_campaign',
		'utm_key',
		'utm_medium',
		'utm_source',
	];

	public function __construct( WebRequest $request, Config $config, protected readonly LoggerInterface $logger ) {
		$this->request = $request;
		$this->config = $config;
	}

	/**
	 * Utility function to get or generate a contribution tracking ID.
	 * Returns the value in an array with the key 'id' and a boolean indicating
	 * if the ID was newly generated.
	 *
	 * @return array{id: string, isNew: bool}
	 */
	private function getOrGenerateContributionTrackingId(): array {
		if ( $this->contributionTrackingIdExists() ) {
			$id = $this->donationDetails->getValue( $this::$contributionTrackingIdKey );
			$isNew = false;
		} else {
			$id = $this->generateId();
			$isNew = true;
		}
		return [
			'id' => $id,
			'isNew' => $isNew,
		];
	}

	/**
	 * Call from outside to handle contribution tracking data logic. This function will follow these steps:
	 * 1. Get or generate a new contribution_tracking_id if none was found in session already (from $donationDetails)
	 * 2. If a new ID was generated, update its value in session and donationDetails
	 * 3. It generates $trackingData from donationDetails with only the relevant info for the queue
	 * 4. If the trackingData changed (aka current hash is different from the last saved hash),
	 *    push the trackingData to the queue (using sendToContributionTrackingQueue) and update the session ct_hash
	 *
	 * @param DonationDetails $donationDetails
	 *
	 * @return void
	 */
	public function handleTrackingData( DonationDetails $donationDetails ): void {
		$this->donationDetails = $donationDetails;
		$idInfo = $this->getOrGenerateContributionTrackingId();
		$id = $idInfo['id'];

		$this->contributionTrackingId = $id;

		if ( $idInfo['isNew'] ) {
			// A new contribution tracking ID was generated because it was not found in donationDetails
			// that is integrated from session
			$this->donationDetails->setValue( $this::$contributionTrackingIdKey, $id );
			$this->request->setSessionData( $this::$contributionTrackingIdKey, $id );
		}
		// Now we have the contribution tracking ID, we can generate the tracking data
		$trackingData = $this->getCleanTrackingData();
		$currentHash = sha1( serialize( $trackingData ) );

		$contributionTrackingDataUpdated = $this->trackingDataUpdated( $currentHash );

		$fn = __FUNCTION__;
		if ( $contributionTrackingDataUpdated ) {
			// Add conversion params after hashing so we can just fire them off on the first
			// pageload and not consider it an update when they are missing after any API post
			foreach ( [ 'gclid', 'fbclid', 'rdt_cid' ] as $conversionParam ) {
				$value = $donationDetails->getValue( $conversionParam );
				if ( $value ) {
					// At most one of these values should ever be populated
					$trackingData['ad_param'] = $conversionParam;
					$trackingData['ad_click_identifier'] = $value;
					break;
				}
			}
			$logger = $this->logger;
			$this->logger->info( $fn . ": Contribution tracking data has changed, sending to queue with DeferredUpdates" );
			DeferredUpdates::addCallableUpdate( function () use ( $trackingData, $id, $logger, $fn ) {
				try {
					$sentId = $this->sendToContributionTrackingQueue( $trackingData, $id );
					$logger->info( "$fn: Contribution tracking data sent to queue with contribution_tracking_id: $sentId" );
				} catch ( \Exception $e ) {
					$logger->error( "$fn: Failed to push contribution tracking data to queue: " . $e->getMessage() );
				}
			} );

			try {
				$this->request->setSessionData( $this->hashKey, $currentHash );
				$this->logger->info( $fn . ": Tracking data hash updated in session with value '$currentHash'" );
			} catch ( \Exception $e ) {
				$this->logger->error( $fn . ": Failed to set new hash key '$currentHash' in session with error = " . $e->getMessage() );
			}
		} else {
			$this->logger->debug( $fn . ": Contribution tracking data has not changed" );
		}
	}

	/**
	 * @return bool True if $donationDetails generated by fetching values from the request and session
	 * has already a value set for 'contribution_tracking_id'
	 */
	private function contributionTrackingIdExists(): bool {
		return $this->donationDetails->isValueSet( $this::$contributionTrackingIdKey );
	}

	private function generateId(): string {
		$generator = SequenceGenerators\Factory::getSequenceGenerator( $this->generatorName );
		return (string)$generator->getNext();
	}

	private function sendToContributionTrackingQueue( array $trackingData, ?string $id = null ): string {
		$id = !$id ? $this->generateId() : $id;

		if ( !isset( $trackingData['ts'] ) || !strlen( $trackingData['ts'] ) ) {
			$trackingData['ts'] = wfTimestamp( TS_MW );
		}

		$queueMessage = [
			'id' => $id,
			'ts' => $trackingData['ts'],
		];

		$queueMessage += $trackingData;

		QueueWrapper::push( $this->queueName, $queueMessage );

		return $queueMessage['id'];
	}

	/**
	 * @param string $current_hash
	 * @return bool
	 */
	private function trackingDataUpdated( string $current_hash ): bool {
		$last_saved_hash = $this->request->getSessionData( $this->hashKey );
		return $current_hash !== $last_saved_hash;
	}

	/**
	 * Clean array of tracking data to contain valid fields
	 *
	 * Compares tracking data array to list of valid tracking fields and
	 * removes any extra tracking fields/data.  Also sets empty values to
	 * 'null' values.
	 * @param bool $unset If set to true, empty values will be unset from the
	 * return array, rather than set to null. (default: false)
	 * @return array Clean tracking data
	 */
	private function getCleanTrackingData( bool $unset = false ): array {
		$trackingData = [];

		foreach ( self::$contributionTrackingFieldNames as $fieldName ) {
			if ( $this->donationDetails->isValueSet( $fieldName ) ) {
				$trackingData[$fieldName] = $this->donationDetails->getValue( $fieldName );
			} else {
				if ( !$unset ) {
					$trackingData[$fieldName] = null;
				}
			}
		}

		// Variant is the new way to a/b test forms. Appeal is still used to
		// render wikitext at the side, but it's almost always JimmyQuote
		if ( $this->donationDetails->isValueSet( 'variant' ) ) {
			$trackingData['payments_form_variant'] = $this->donationDetails->getValue( 'variant' );
		}
		// Always sent, unlike the legacy forms which only send 1. ComboWiki sends a message on
		// page load and another on submit, and Civi only updates the fields in each message,
		// so a donor who loads the page as recurring and then gives one time needs a 0 here
		$trackingData['is_recurring'] = $this->donationDetails->getValue( 'recurring' ) === '1' ? 1 : 0;
		// The fee choice made on the page (or pay_the_fee from the banner on page load).
		// Sent as its own field, so Civi doesn't have to read it from ptf_1 in the utm_key
		$trackingData['is_pay_fee'] = $this->donationDetails->getValue( 'pay_the_fee' ) === '1' ? 1 : 0;

		// Add banner history log id if sent and enabled
		if ( $this->donationDetails->isValueSet( 'bannerhistlog' ) ) {
			if ( $this->config->has( 'EnableBannerHistoryLog' ) && $this->config->get( 'EnableBannerHistoryLog' ) ) {
				$trackingData['banner_history_log_id'] = $this->donationDetails->getValue( 'bannerhistlog' );
			}
		}
		return $trackingData;
	}
}
