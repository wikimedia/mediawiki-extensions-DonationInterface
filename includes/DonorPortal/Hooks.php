<?php

namespace MediaWiki\Extension\DonationInterface\DonorPortal;

use MediaWiki\Config\Config;
use MediaWiki\MainConfigNames;
use MediaWiki\ResourceLoader\Context;
use MediaWiki\ResourceLoader\FilePath;
use MediaWiki\ResourceLoader\Hook\ResourceLoaderRegisterModulesHook;
use MediaWiki\ResourceLoader\ResourceLoader;

class Hooks implements
	ResourceLoaderRegisterModulesHook
{
	public function onResourceLoaderRegisterModules( ResourceLoader $resourceLoader ): void {
		// MediaWiki 1.47 and later has vue-router in core. Remove this hook and
		// resources/lib/vue-router/ when support for 1.43 stops.
		if ( $resourceLoader->isModuleRegistered( 'vue-router' ) ) {
			return;
		}
		$resourceLoader->register( [
			'vue-router' => [
			'packageFiles' => [
				[
					'name' => 'resources/lib/vue-router/vue-router.js',
					'callback' => static function ( Context $context, Config $config ) {
						// Use the development version if development mode is enabled, or if we're in debug mode
						$file = $config->get( MainConfigNames::VueDevelopmentMode ) || $context->getDebug() ?
							'resources/lib/vue-router/vue-router.global.js' :
							'resources/lib/vue-router/vue-router.global.prod.js';
						$extensionDirectory = $config->get( MainConfigNames::ExtensionDirectory );
						// The file shipped by Vuex does var Vuex = ...;, but doesn't export it
						// Add module.exports = Vuex; programmatically, and import Vue
						return "var Vue=require('vue');" .
							file_get_contents( $extensionDirectory . '/DonationInterface' . "/$file" ) .
							';module.exports=VueRouter;';
					},
					'versionCallback' => static function ( Context $context, Config $config ) {
						$file = $config->get( MainConfigNames::VueDevelopmentMode ) || $context->getDebug() ?
							'resources/lib/vue-router/vue-router.global.js' :
							'resources/lib/vue-router/vue-router.global.prod.js';
						$extensionDirectory = $config->get( MainConfigNames::ExtensionDirectory );
						return new FilePath( $file,
							$extensionDirectory . '/DonationInterface'
						);
					}
				],
			],
			"dependencies" => [ 'vue' ],
			] ] );
	}
}
