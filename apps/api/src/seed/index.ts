import { runSeed } from './cli.js';

process.exitCode = await runSeed(process.env, process.argv.slice(2));
