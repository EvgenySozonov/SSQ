import { loadEnvFile } from '../platform/env-file.js';
import { runSeed } from './cli.js';

loadEnvFile();
process.exitCode = await runSeed(process.env, process.argv.slice(2));
