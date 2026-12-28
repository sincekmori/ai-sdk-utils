import type { FetchFunction } from "ai-sdk-catalog";
import { type Host, vendors } from "ai-sdk-catalog-settings";

import { origin } from "../mock/place.ts";

// The example's demo mode: requests meant for the vendors' own endpoints go to
// the stand-in server on this machine (mock/server.ts) instead. Nothing leaves
// the machine and no real key is needed, yet every request is the one the
// vendor's SDK really builds.

/**
 * Each vendor's own endpoint, with where its stand-in is: under the vendor's
 * name, at the path of the vendor's own. Every vendor the screen has is moved,
 * so one that is added to it cannot be sent a request by this example.
 */
const places = Object.entries(vendors).map(
	([id, { baseURL }]) => [baseURL, `${origin}/${id}${new URL(baseURL).pathname}`] as const,
);

const moved = (url: string): string => {
	const place = places.find(([real]) => url.startsWith(real));
	return place === undefined ? url : url.replace(place[0], place[1]);
};

/** A fetch that sends what is meant for a vendor's own endpoint to its stand-in. */
const standIn =
	(inner: FetchFunction): FetchFunction =>
	(input, init) =>
		input instanceof Request
			? inner(new Request(moved(input.url), input), init)
			: inner(moved(String(input)), init);

/** A host whose requests for the vendors' own endpoints go to the stand-in server. */
const standInHost = (host: Host): Host => ({
	...host,
	fetch: standIn(host.fetch ?? globalThis.fetch),
});

export { standIn, standInHost };
