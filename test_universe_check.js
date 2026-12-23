const { initializeUniverse, getPagedUniverse } = require('./server/stockUniverseService');

async function test() {
    console.log('Initializing...');
    await initializeUniverse();
    console.log('Fetching Page 1...');
    const paged = await getPagedUniverse(1, 10);
    console.log(`Total: ${paged.total}, Data Length: ${paged.data.length}`);
    if (paged.data.length > 0) {
        console.log('Sample Stock:', paged.data[0]);
    } else {
        console.log('ERROR: No data returned');
    }
}

test().catch(console.error);
