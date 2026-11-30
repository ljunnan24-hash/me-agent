// Loopback Python house calls the same catalogue as the Edge Function, offline.
import {readFileSync} from "node:fs";
import {lookup} from "../functions/leo/catalog.mjs";
const {args, scene} = JSON.parse(readFileSync(0, "utf8"));
process.stdout.write(JSON.stringify(lookup(args, scene)));
