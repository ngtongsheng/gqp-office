import { z } from "zod";

export const NOT_FOUND = "Could not find that sample. Reload the page.";
export const TRY_AGAIN = "Could not save. Try again.";

/** A sample id from the browser; a bad one reads as a sample that is gone. */
export const sampleId = z.uuid({ error: NOT_FOUND });
