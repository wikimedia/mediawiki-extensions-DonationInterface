<?php

use MediaWiki\Api\ApiMain;
use MediaWiki\Context\RequestContext;
use MediaWiki\Deferred\DeferredUpdates;
use MediaWiki\Extension\DonationInterface\ComboWiki\DataIntegrator;
use MediaWiki\Extension\DonationInterface\ComboWiki\Hooks as ComboWikiHooks;
use MediaWiki\Extension\DonationInterface\Special\Donate;
use MediaWiki\Request\FauxRequest;
use SmashPig\Core\Context;
use SmashPig\Core\DataStores\QueueWrapper;

/**
 * @group Fundraising
 * @group DonationInterface
 * @group ComboWiki
 * @covers \MediaWiki\Extension\DonationInterface\ComboWiki\Hooks
 */
class ComboWikiApiTest extends DonationInterfaceApiTestCase {

	/**
	 * Donors submit from the Vue app rather than from Special:Donate, so
	 * the donate request identifies itself with the 'result_page' param.
	 *
	 * NOTE: this drives the hook directly. ApiTestCase builds ApiMain itself
	 * rather than going through ApiEntryPoint, which is the only place
	 * ApiBeforeMain fires, so a doApiRequest() here would never reach it.
	 */
	public function testDonateApiTagsComboWikiDonations(): void {
		$main = $this->apiMainForParams( [ 'result_page' => Donate::IDENTIFIER ] );
		$this->newHooks()->onApiBeforeMain( $main );

		$this->assertSame( Donate::IDENTIFIER, Context::get()->getSourceType() );
	}

	/**
	 * Donations from the payments-wiki forms keep the source type they have
	 * always had.
	 */
	public function testDonateApiLeavesOtherDonationsAlone(): void {
		$main = $this->apiMainForParams( [] );
		$this->newHooks()->onApiBeforeMain( $main );

		$this->assertSame( 'payments', Context::get()->getSourceType() );
	}

	/**
	 * A donor who loads the page as monthly and then gives one time: the
	 * submit message must say so, or the page load's is_recurring = 1 stays
	 * on the contribution tracking row.
	 */
	public function testSubmitSendsIsRecurringZeroAfterChangingToOneTime(): void {
		$message = $this->submitAndGetTrackingMessage( [ 'recurring' => '0' ], [ 'recurring' => '1' ] );

		$this->assertSame( 0, $message['is_recurring'] );
		$this->assertSame( 'B1.combowiki.cc', $message['utm_source'] );
	}

	public function testSubmitSendsIsRecurringForRecurringDonation(): void {
		$message = $this->submitAndGetTrackingMessage( [ 'recurring' => '1' ], [ 'recurring' => '' ] );

		$this->assertSame( 1, $message['is_recurring'] );
		$this->assertSame( 'B1.combowiki.rcc', $message['utm_source'] );
	}

	public function testSubmitSendsIsPayFeeWhenTheDonorCoversTheFee(): void {
		$message = $this->submitAndGetTrackingMessage( [ 'pay_the_fee' => '1' ] );

		$this->assertSame( 1, $message['is_pay_fee'] );
		$this->assertSame( 'vw_1280~vh_577~time_37', $message['utm_key'] );
		$this->assertSame( '12.00', $message['amount'] );
	}

	/**
	 * A banner can send pay_the_fee=1, which is in the page load session. The
	 * choice on the page replaces it.
	 */
	public function testSubmitSendsIsPayFeeZeroWhenTheDonorUnticksTheFee(): void {
		$message = $this->submitAndGetTrackingMessage( [ 'pay_the_fee' => '0' ], [ 'pay_the_fee' => '1' ] );

		$this->assertSame( 0, $message['is_pay_fee'] );
	}

	/**
	 * Switching between one time and recurring on the page keeps the donation on
	 * the same contribution tracking row and order id. The adapters get a fresh
	 * order id for each new payment attempt in ensureUniqueOrderID.
	 *
	 * @dataProvider provideFrequencySwitches
	 */
	public function testFrequencySwitchKeepsThePageLoadTrackingRow(
		string $pageLoadRecurring, string $submittedRecurring
	): void {
		$request = new FauxRequest( [
			'action' => 'di_donate_gravy',
			'result_page' => Donate::IDENTIFIER,
			'gateway' => 'gravy',
			'amount' => '12',
			'currency' => 'USD',
			'country' => 'US',
			'payment_method' => 'cc',
			'recurring' => $submittedRecurring,
		], true, [
			'sequence' => 1,
			DataIntegrator::$DONATION_DETAILS_SESSION_KEY => [
				'contribution_tracking_id' => '12345',
				'order_id' => '12345.1',
				'amount' => '10',
				'currency' => 'USD',
				'country' => 'US',
				'gateway' => 'gravy',
				'payment_method' => '',
				'recurring' => $pageLoadRecurring,
				'utm_source' => 'B1.combowiki.',
			],
		] );
		// The donate API builds the gateway adapter from the main request
		RequestContext::getMain()->setRequest( $request );
		$context = new RequestContext();
		$context->setRequest( $request );

		$main = new ApiMain( $context );
		$this->newHooks()->onApiBeforeMain( $main );
		$adapter = new GravyAdapter();

		$this->assertSame( '12345', $adapter->getData_Unstaged_Escaped( 'contribution_tracking_id' ) );
		$this->assertSame( '12345.1', $adapter->getData_Unstaged_Escaped( 'order_id' ) );
	}

	public static function provideFrequencySwitches(): array {
		return [
			'monthly page load, gives one time' => [ '1', '0' ],
			'one time page load, gives monthly' => [ '', '1' ],
		];
	}

	/**
	 * Calls the hook for a ComboWiki donate API request, with the Donor session
	 * that Special:Donate saved on page load.
	 *
	 * @param array $posted Replaces some of the donate API params
	 * @param array $session Replaces some of the page load session values
	 * @return array The contribution tracking message sent on submit
	 */
	private function submitAndGetTrackingMessage( array $posted, array $session = [] ): array {
		$sessionDetails = array_merge( [
			'contribution_tracking_id' => '12345',
			'amount' => '10',
			'currency' => 'USD',
			'country' => 'US',
			'ip_country' => 'US',
			'language' => 'en',
			'appeal' => 'JimmyQuote',
			'gateway' => 'gravy',
			'payment_method' => '',
			'recurring' => '',
			'utm_source' => 'B1.combowiki.',
			'utm_medium' => 'sitenotice',
			'utm_campaign' => 'C1',
		], $session );
		$params = array_merge( [
			'action' => 'di_donate_gravy',
			'result_page' => Donate::IDENTIFIER,
			'gateway' => 'gravy',
			'amount' => '12',
			'currency' => 'USD',
			'country' => 'US',
			'payment_method' => 'cc',
			'recurring' => '0',
			'utm_key' => 'vw_1280~vh_577~time_37',
		], $posted );
		$main = $this->apiMainForParams(
			$params,
			[ DataIntegrator::$DONATION_DETAILS_SESSION_KEY => $sessionDetails ]
		);

		$this->newHooks()->onApiBeforeMain( $main );
		DeferredUpdates::doUpdates();

		$message = QueueWrapper::getQueue( 'contribution-tracking' )->pop();
		$this->assertNotNull( $message, 'Expected a contribution tracking message on submit' );
		$this->assertSame( '12345', $message['id'] );
		return $message;
	}

	private function apiMainForParams( array $params, array $session = [] ): ApiMain {
		$context = new RequestContext();
		$context->setRequest( new FauxRequest( $params, true, $session ) );
		$main = new ApiMain( $context );
		return $main;
	}

	private function newHooks(): ComboWikiHooks {
		$services = $this->getServiceContainer();
		return new ComboWikiHooks(
			$services->getMainConfig(),
			$services->getService( 'DonationInterface.LoggerFactory' )
		);
	}
}
