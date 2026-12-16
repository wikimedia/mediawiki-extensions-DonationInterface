<?php

use MediaWiki\Extension\DonationInterface\FraudFilters\FraudService;
use MediaWiki\MediaWikiServices;
use Psr\Log\LogLevel;
use SmashPig\Core\PaymentError;
use SmashPig\Core\ValidationError;
use SmashPig\PaymentData\FinalStatus;
use SmashPig\PaymentData\ValidationAction;
use SmashPig\PaymentProviders\Braintree\PaymentProvider;
use SmashPig\PaymentProviders\Braintree\TransactionType;
use SmashPig\PaymentProviders\PaymentProviderFactory;
use SmashPig\PaymentProviders\Responses\CreatePaymentResponse;

class BraintreeAdapter extends GatewayAdapter {

	const GATEWAY_NAME = 'Braintree';
	const IDENTIFIER = 'braintree';
	const GLOBAL_PREFIX = 'wgBraintreeGateway';

	protected function defineOrderIDMeta() {
		// TODO: Implement defineOrderIDMeta() method.
		$this->order_id_meta = [
			'ct_id' => true,
			'generate' => true,
		];
	}

	/**
	 * @param CreatePaymentResponse $createPaymentResult
	 * @param PaymentProvider $provider
	 * @return PaymentResult
	 */
	protected function handleCreatedPayment(
		CreatePaymentResponse $createPaymentResult, PaymentProvider $provider
	): PaymentResult {
		$transactionStatus = $createPaymentResult->getStatus();

		$paymentResult = PaymentResult::newSuccess();
		$outcome = FraudService::OUTCOME_AUTH_SUCCESS;
		$sentOutcome = false;

		if ( !$createPaymentResult->isSuccessful() ) {
			$paymentResult = PaymentResult::newFailure();
			$errorLogMessage = 'Unsuccessful createPayment response from gateway: ';
			$errorLogMessage .= $createPaymentResult->getStatus() . " : ";
			$errorLogMessage .= json_encode( $createPaymentResult->getRawResponse() );
			$this->logger->info( $errorLogMessage );
			$outcome = FraudService::OUTCOME_AUTH_DECLINE;
			// TODO: set 'suspected fraud' for selected braintree decline codes in SmashPig
			if ( $createPaymentResult->isSuspectedFraud() ) {
				$outcome |= FraudService::OUTCOME_PROCESSOR_FLAGGED_FRAUD;
			}
			// TODO: add error category and raw error text
			Gateway_Extras_CustomFilters::markPaymentAttemptOutcome(
				$this, $outcome, 'braintree'
			);
			$sentOutcome = true;
		} else {
			$donorDetails = $createPaymentResult->getDonorDetails();
			// Pull in new data from result if available.
			$this->addResponseData( [
				'auth_id' => $createPaymentResult->getAuthID(),
				'gateway_txn_id' => $createPaymentResult->getGatewayTxnId(), // this is always new
				'first_name' => $donorDetails->getFirstName() ?? $this->dataObj->getVal( 'first_name' ),
				'last_name' => $donorDetails->getLastName() ?? $this->dataObj->getVal( 'last_name' ),
				'user_name' => $donorDetails->getUserName(),
				'email' => $donorDetails->getEmail() ?? $this->dataObj->getVal( 'email' ),
				'phone' => $donorDetails->getPhone(), // we don't usually collect this
				'processor_contact_id' => $createPaymentResult->getProcessorContactID(), // we need this to delete the customer record
				'backend_processor_contact_id' => $createPaymentResult->getBackendProcessorContactID(),
				'backend_processor' => $createPaymentResult->getBackendProcessor(),
				// The following will be unset for PayPal till capture but we might get it for Venmo at auth
				'backend_processor_txn_id' => $createPaymentResult->getBackendProcessorTransactionId()
			] );
		}

		// if its recurring, the response will have a token and processor contact id
		if ( $createPaymentResult->getRecurringPaymentToken() ) {
			$this->addResponseData( [
				'recurring_payment_token' => $createPaymentResult->getRecurringPaymentToken(),
				'processor_contact_id' => $createPaymentResult->getProcessorContactID(),
				'backend_processor_contact_id' => $createPaymentResult->getBackendProcessorContactID(),
			] );
		}

		switch ( $transactionStatus ) {
			case FinalStatus::PENDING:
			case FinalStatus::PENDING_POKE:
				$this->logPending();
				$this->runAntifraudFilters();
				if ( $this->getValidationAction() !== ValidationAction::PROCESS ) {
					$this->finalizeInternalStatus( FinalStatus::FAILED );
					$paymentResult = PaymentResult::newFailure();
					Gateway_Extras_CustomFilters::markPaymentAttemptOutcome(
						$this, $outcome | FraudService::OUTCOME_BLOCKED_BY_FILTER, 'braintree'
					);
				} else {
					Gateway_Extras_CustomFilters::markPaymentAttemptOutcome(
						$this, $outcome, 'braintree'
					);

					$this->setCurrentTransaction( TransactionType::CAPTURE );
					$capturePaymentParams = $this->buildRequestArray();
					$capturePaymentResponse = $provider->approvePayment( $capturePaymentParams );
					$responseData = [
						'capture_id' => $capturePaymentResponse->getCaptureID(),
					];
					if ( $capturePaymentResponse->getBackendProcessorTransactionId() ) {
						$responseData['backend_processor_txn_id'] = $capturePaymentResponse->getBackendProcessorTransactionId();
					}
					$this->addResponseData( $responseData );
					$this->finalizeInternalStatus( $capturePaymentResponse->getStatus() );
				}

				break;
			default:
				if ( !$sentOutcome ) {
					Gateway_Extras_CustomFilters::markPaymentAttemptOutcome(
						$this, $outcome, 'braintree'
					);
				}
				// Log and send the payments-init message, and clean out the session
				$this->finalizeInternalStatus( $transactionStatus );
		}

		// Run some post-donation filters and send donation queue message
		$this->postProcessDonation();
		return $paymentResult;
	}

	public function doPayment(): PaymentResult {
		$this->ensureUniqueOrderID();
		$this->session_addDonorData();
		$this->setCurrentTransaction( TransactionType::AUTHORIZE );
		Gateway_Extras_CustomFilters::onGatewayReady( $this );
		$this->runSessionVelocityFilter();
		if ( $this->getValidationAction() !== ValidationAction::PROCESS ) {
			Gateway_Extras_CustomFilters::markPaymentAttemptOutcome( $this, FraudService::OUTCOME_BLOCKED_BY_FILTER );
			return PaymentResult::newFailure( [ new PaymentError(
				'internal-0000',
				"Failed pre-process checks for payment.",
				LogLevel::INFO
			) ] );
		}
		$provider = PaymentProviderFactory::getProviderForMethod(
			$this->getPaymentMethod()
		);
		'@phan-var PaymentProvider $provider';
		$createPaymentParams = $this->buildRequestArray();
		$this->logger->info( "Calling createPayment for Braintree payment with: " . json_encode( $createPaymentParams ) );
		$createPaymentResult = $provider->createPayment( $createPaymentParams );
		$this->incrementSequenceNumber();
		$validationErrors = $createPaymentResult->getValidationErrors();
		// If there are validation errors, present them for correction with a
		// 'refresh' type PaymentResult
		if ( count( $validationErrors ) > 0 ) {
			return $this->getLocalizedValidationErrorResult( $validationErrors );
		}
		$this->logger->info( "Returned PSP Reference {$createPaymentResult->getGatewayTxnId()}" );

		// If we DON'T need to redirect, handle the fraud checks and any
		// necessary payment capture step here and now.
		return $this->handleCreatedPayment( $createPaymentResult, $provider );
	}

	/**
	 * We tokenize the payment using client-side code, so just return a newRefresh
	 * here to render the form again. The client-side code will call the API to
	 * capture the payment then redirect to the result page.
	 *
	 * If the donor cancelled at PayPal, PayPal sends them to the cancelUrl, which
	 * has paypalCancel=1. In that case mark the attempt as cancelled and show the
	 * fail page, which has a 'cancelled' heading and a link to try again.
	 *
	 * @param array $requestValues
	 * @return PaymentResult
	 */
	public function processDonorReturn( array $requestValues ): PaymentResult {
		if ( !empty( $requestValues['paypalCancel'] ) ) {
			$this->logger->info( 'Donor cancelled the payment at PayPal' );
			$this->finalizeInternalStatus( FinalStatus::CANCELLED );
			return PaymentResult::newFailure();
		}
		return PaymentResult::newRefresh();
	}

	/**
	 * PayPal adds 'token' to the returnUrl. Using it here makes ResultSwitcher
	 * mark the return as processed, so if the donor reloads the result page
	 * they see the thank you page instead of the token being used again.
	 *
	 * PayPal also adds 'token' to the cancelUrl. We return null for a cancel,
	 * so a reload of the cancel page shows the cancel page again and not the
	 * thank you page.
	 *
	 * @param array $requestValues
	 * @return string|null
	 */
	public function getRequestProcessId( $requestValues ) {
		if ( !empty( $requestValues['paypalCancel'] ) ) {
			return null;
		}
		return $requestValues['token'] ?? null;
	}

	protected function defineTransactions() {
		$this->transactions = [
			TransactionType::AUTHORIZE => [
				'request' => [
					'amount',
					'city',
					'country',
					'currency',
					'description',
					'email',
					'phone',
					'first_name',
					'last_name',
					'order_id',
					'postal_code',
					'state_province',
					'street_address',
					'user_ip',
					'recurring',
					'payment_token',
					'device_data',
					'user_name',
					'customer_id',
					'gateway_session_id',
					'processor_contact_id'
				],
				'values' => [
					'description' => WmfFramework::formatMessage( 'donate_interface-donation-description' ),
				]
			],
			TransactionType::CAPTURE => [
				'request' => [
					'gateway_txn_id'
				]
			]
		];
	}

	protected function defineAccountInfo() {
		$this->accountInfo = [];
	}

	public function getClientToken(): string {
		$provider = PaymentProviderFactory::getProviderForMethod(
			$this->getPaymentMethod()
		);
		'@phan-var PaymentProvider $provider';
		$createPaymentSessionResponse = $provider->createPaymentSession();
		return $createPaymentSessionResponse->getPaymentSession();
	}

	/**
	 * @param ValidationError[] $validationErrors
	 * @return PaymentResult
	 */
	protected function getLocalizedValidationErrorResult( array $validationErrors ): PaymentResult {
		$localizedErrors = [];
		foreach ( $validationErrors as $error ) {
			$field = $error->getField();
			$debugMessage = $error->getDebugMessage();
			if ( in_array( $field, [ 'payment_method', 'order_id', 'payment_token' ] ) ) {
				// This means the generated token was invalid.
				$urlParameterKeys = [ 'payment_method',
					'recurring',
					'uselang',
					'language',
					'currency',
					'amount',
					'country',
					'utm_source',
					'utm_medium',
					'utm_campaign' ];
				$urlParameters = [];
				foreach ( $urlParameterKeys as $key ) {
					if ( isset( $this->unstaged_data[$key] ) ) {
						$urlParameters[$key] = $this->unstaged_data[$key];
					}
				}
				$messageKey = 'donate_interface-donate-error-try-again-html';
				$messageParams = [
					GatewayChooser::buildGatewayPageUrl( 'braintree', $urlParameters, MediaWikiServices::getInstance()->getMainConfig() ),
					$this->localizeGlobal( 'OtherWaysURL' ),
					$this->getGlobal( 'ProblemsEmail' )
				];
			} else {
				if ( $field === 'currency' ) {
					$messageKey = 'donate_interface-error-msg-invalid-currency';
				} elseif ( $field === 'device_data' ) {
					$messageKey = 'donate_interface-error-msg-invalid-device-data';
				} else {
					$messageKey = 'donate_interface-error-msg-' . $field;
				}
				$messageParams = [];
			}
			$localizedErrors[] = new ValidationError(
				$field, $messageKey, $messageParams
			);
			$this->logger->info(
				'createPayment call came back with validation error in ' . $field . ( $debugMessage ? ' with message: ' . $debugMessage : '' )
			);
		}
		return PaymentResult::newFailure( $localizedErrors );
	}

	/** @inheritDoc */
	public function getCurrencies( $options = [] ) {
		if ( $this->dataObj->getVal( 'payment_method' ) === 'venmo' ) {
			return [ 'USD' ];
		}
		return parent::getCurrencies( $options );
	}

	protected function getQueueDonationMessage(): array {
		$message = parent::getQueueDonationMessage();
		// save external_identifier as venmo user_name
		if ( isset( $this->unstaged_data['user_name'] ) ) {
			$message['external_identifier'] = $this->unstaged_data['user_name'];
		}

		return $message;
	}
}
