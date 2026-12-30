const REQUIRED_ENV = [
    'BSE_MARKET_DATA_API_BASE_URL',
    'BSE_MARKET_DATA_API_KEY'
];

function getBseProviderStatus(env = process.env) {
    const missing = REQUIRED_ENV.filter(key => !env[key]);
    const requested = env.BSE_MARKET_DATA_ENABLED === 'true';
    const configured = missing.length === 0;

    return {
        provider: 'BSE_OFFICIAL_DATA_FEED',
        status: requested && configured ? 'CREDENTIALS_CONFIGURED_SCHEMA_PENDING' : 'WAITING_FOR_SUBSCRIPTION',
        enabled: false,
        credentialsConfigured: configured,
        missingEnvironment: missing,
        message: requested && configured
            ? 'Credentials are present, but the BSE plan-specific API specification and response mapping must be reviewed before requests are enabled.'
            : 'BSE data access requires KYC, a selected data plan, a signed agreement and provider-issued technical details. No BSE scraping or guessed endpoints are used.'
    };
}

module.exports = { getBseProviderStatus };
