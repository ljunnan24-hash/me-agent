// @ts-nocheck
import { handle } from "./service.mjs";
Deno.serve(request => handle(request, () => Deno.env.get("DEEPSEEK_API_KEY")));
