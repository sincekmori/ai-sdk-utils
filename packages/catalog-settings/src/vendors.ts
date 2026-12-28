// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type AnthropicProviderSettings, createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { VendorFactory } from "ai-sdk-catalog";

// The vendors the screen offers. They are the library's, not the app's: an app
// says what it uses models for, and nothing about where models come from.

/** One vendor: an AI SDK package, and what its settings are. */
interface Vendor {
	/** The name shown on screen. */
	label: string;
	/** The vendor's AI SDK factory. */
	create: VendorFactory;
	/** The vendor's own endpoint: what the address starts as, and what a config leaves out. */
	baseURL: string;
	/**
	 * The settings of the vendor's factory the form offers, besides the ones
	 * every vendor has (the key, the address, the headers). Each is one line of
	 * text, and its name is its label.
	 */
	options: readonly string[];
	/** What holds for a server that speaks this vendor's API at an address of its own. */
	elsewhere?: {
		/** The settings the form writes for such a provider, and takes back as its own. */
		settings: Readonly<Record<string, unknown>>;
		/** Such a server says which models it has, at `/models`. */
		listsModels: boolean;
	};
}

/**
 * Anthropic's API as a page calls it. A request from a page, a webview's
 * included, carries the page's origin, and Anthropic turns such a request away
 * at the CORS preflight unless it says that calling the API directly is meant.
 * The key on this screen is the user's own, entered by them, which is the case
 * the header is for. A config's own headers still win.
 */
const createAnthropicFromPage: VendorFactory = (settings: AnthropicProviderSettings) =>
	createAnthropic({
		...settings,
		headers: { "anthropic-dangerous-direct-browser-access": "true", ...settings.headers },
	});

/** The vendors, in the order the screen lists them, by the name a config's `vendor` uses. */
const vendors: Readonly<Record<string, Vendor>> = {
	google: {
		label: "Google",
		create: createGoogle,
		baseURL: "https://generativelanguage.googleapis.com/v1beta",
		options: [],
	},
	openai: {
		label: "OpenAI",
		create: createOpenAI,
		baseURL: "https://api.openai.com/v1",
		options: ["organization", "project"],
		elsewhere: {
			// OpenAI's SDK speaks the Responses API and, unless told otherwise,
			// refers to earlier turns by ids kept on OpenAI's servers. A server at
			// another address keeps none, so there each request carries the turns
			// themselves.
			settings: { providerOptions: { openai: { store: false } } },
			// Ollama, LM Studio: this is how a local server says what it has.
			listsModels: true,
		},
	},
	anthropic: {
		label: "Anthropic",
		create: createAnthropicFromPage,
		baseURL: "https://api.anthropic.com/v1",
		options: [],
	},
};

/** The table `createCatalog` takes: each vendor's factory by its name. */
const factories: Record<string, VendorFactory> = Object.fromEntries(
	Object.entries(vendors).map(([id, { create }]) => [id, create]),
);

/** An address as it is compared: without the spaces around it and the slash at its end. */
const trimmed = (address: string): string => address.trim().replace(/\/+$/u, "");

/** Whether an address is a vendor's own. An address left empty is. */
const isOwn = (vendor: Vendor, address: string): boolean =>
	trimmed(address) === "" || trimmed(address) === vendor.baseURL;

export { factories, isOwn, trimmed, type Vendor, vendors };
