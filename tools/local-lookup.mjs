// Loopback Python house calls the same catalogue as the Edge Function, offline.
import {readFileSync} from "node:fs";
import {lookup, conversationEvidence} from "../functions/leo/catalog.mjs";
const {args, scene, question, history} = JSON.parse(readFileSync(0, "utf8"));
process.stdout.write(JSON.stringify(typeof question === "string" ? conversationEvidence(question,history) : lookup(args, scene)));
