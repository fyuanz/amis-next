process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({target: 'es6'});
require('ts-node/register');
require('./build-schemas.ts');
