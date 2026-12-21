/* global describe it expect jest beforeEach afterEach */

const VueTestUtils = require( '@vue/test-utils' );

const EmployerField = require( '../../../modules/ext.donationInterface.comboWiki/components/EmployerField.vue' );

// employerSearch results for "bank", where the parent company and its subsidiaries
// share the parent's contact ID, as the Civi employer file export writes them
const BANK_RESULTS = [
	{ id: '200', name: 'Acme Bank' },
	{ id: '200', name: 'Acme Bank of New York' },
	{ id: '200', name: 'Acme Bank and Trust Co' },
	{ id: '45', name: 'Bankside Action Fund' }
];

// The arguments of the last time the component emitted an event
const lastEmitted = ( wrapper, event ) => wrapper.emitted( event ).slice( -1 )[ 0 ];

describe( 'EmployerField', () => {
	let post;

	beforeEach( () => {
		mw.util.debounce = ( fn ) => fn;
		post = jest.spyOn( mw.Api.prototype, 'post' )
			.mockResolvedValue( { result: BANK_RESULTS } );
	} );

	afterEach( () => {
		post.mockRestore();
		delete mw.util.debounce;
	} );

	const searchBank = async () => {
		const wrapper = VueTestUtils.mount( EmployerField );
		const lookup = wrapper.findComponent( { name: 'CdxLookup' } );
		lookup.vm.$emit( 'input', 'bank' );
		await VueTestUtils.flushPromises();
		return { wrapper, lookup };
	};

	it( 'gives each employer sharing a contact ID its own menu item', async () => {
		const { lookup } = await searchBank();
		const items = lookup.props( 'menuItems' );

		expect( items.map( ( item ) => item.label ) ).toEqual( BANK_RESULTS.map( ( item ) => item.name ) );
		expect( new Set( items.map( ( item ) => item.value ) ).size ).toBe( BANK_RESULTS.length );
	} );

	it( 'sends the subsidiary name with the parent contact ID when a subsidiary is selected', async () => {
		const { wrapper, lookup } = await searchBank();
		const subsidiary = lookup.props( 'menuItems' )[ 1 ];

		lookup.vm.$emit( 'update:selected', subsidiary.value );

		expect( lastEmitted( wrapper, 'update:employer' ) ).toEqual( [ 'Acme Bank of New York' ] );
		expect( lastEmitted( wrapper, 'update:employer-id' ) ).toEqual( [ 200 ] );
	} );

	it( 'restores the same subsidiary when the donor retypes its name', async () => {
		const { wrapper, lookup } = await searchBank();
		lookup.vm.$emit( 'update:selected', lookup.props( 'menuItems' )[ 2 ].value );
		lookup.vm.$emit( 'update:selected', null );
		lookup.vm.$emit( 'input', 'Acme Bank and Trust Co' );
		await VueTestUtils.flushPromises();

		expect( lastEmitted( wrapper, 'update:employer' ) ).toEqual( [ 'Acme Bank and Trust Co' ] );
		expect( lastEmitted( wrapper, 'update:employer-id' ) ).toEqual( [ 200 ] );
	} );
} );
