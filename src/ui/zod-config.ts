import { z } from "zod";

// Zod probes `new Function("")` to decide whether it may compile fast paths, which `script-src 'self'` reports as a
// CSP violation. Importing this module first (see main.ts) switches the probe off before any schema is evaluated.
z.config({ jitless: true });
