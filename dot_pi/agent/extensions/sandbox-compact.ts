/**
 * sandbox-compact — shorten pi-sandbox's footer status.
 *
 * pi-sandbox publishes `🔒 Sandbox: 8 domains, 2 write paths` under the
 * `sandbox` status key and exposes no config to change that text. zentui hides
 * the verbose key (components.footer.styles.starship.extensionStatuses
 * .placements.sandbox = "off") and this extension re-publishes the same facts as
 * `sbx 8d/2w` under its own key, so the footer stays honest but cheap.
 *
 * Counts mirror pi-sandbox's own merge rules (src/config.ts):
 *   allowedDomains -> union of global + project configs, defaults only when
 *                     neither file mentions it
 *   allowWrite     -> last layer that defines the array wins
 * The config files are re-read by mtime on a slow poll, so `/sandbox-allow`
 * updates the numbers without a reload.
 */

import {
	CONFIG_DIR_NAME,
	getAgentDir,
	type ExtensionAPI,
	type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KEY = "sbx";
const POLL_MS = 3000;

/** pi-sandbox DEFAULT_CONFIG.network.allowedDomains */
const DEFAULT_DOMAINS = [
	"npmjs.org",
	"*.npmjs.org",
	"registry.npmjs.org",
	"registry.yarnpkg.com",
	"pypi.org",
	"*.pypi.org",
	"github.com",
	"*.github.com",
	"api.github.com",
	"raw.githubusercontent.com",
];
/** pi-sandbox DEFAULT_CONFIG.filesystem.allowWrite */
const DEFAULT_WRITE = [".", "/tmp"];

type Json = Record<string, unknown>;

/** pi-sandbox tolerates comments; strip line comments before JSON.parse. */
function readJson(path: string): Json {
	try {
		const raw = readFileSync(path, "utf8").replace(/^\s*\/\/.*$/gm, "");
		const parsed: unknown = JSON.parse(raw);
		return parsed && typeof parsed === "object" ? (parsed as Json) : {};
	} catch {
		return {};
	}
}

function strings(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter((entry): entry is string => typeof entry === "string");
}

function union(
	a: string[] | undefined,
	b: string[] | undefined,
	fallback: string[],
): string[] {
	if (a === undefined && b === undefined) return fallback;
	return [...new Set([...(a ?? []), ...(b ?? [])])];
}

function configOf(value: unknown): Json {
	return value && typeof value === "object" ? (value as Json) : {};
}

function describe(ctx: ExtensionContext): string | undefined {
	const globalConfig = readJson(join(getAgentDir(), "sandbox.json"));
	const projectConfig = readJson(join(ctx.cwd, CONFIG_DIR_NAME, "sandbox.json"));

	const globalNetwork = configOf(globalConfig.network);
	const projectNetwork = configOf(projectConfig.network);
	const globalFilesystem = configOf(globalConfig.filesystem);
	const projectFilesystem = configOf(projectConfig.filesystem);

	const enabled = (projectConfig.enabled ?? globalConfig.enabled ?? true) !== false;
	if (!enabled) return undefined;

	const domains = union(
		strings(globalNetwork.allowedDomains),
		strings(projectNetwork.allowedDomains),
		DEFAULT_DOMAINS,
	);
	const write =
		strings(projectFilesystem.allowWrite) ??
		strings(globalFilesystem.allowWrite) ??
		DEFAULT_WRITE;
	const networkOff = (projectNetwork.disabled ?? globalNetwork.disabled ?? false) === true;

	const domainLabel = networkOff ? "off" : domains.includes("*") ? "all" : `${domains.length}d`;
	return `sbx ${domainLabel}/${write.length}w`;
}

export default function (pi: ExtensionAPI): void {
	let timer: ReturnType<typeof setInterval> | undefined;
	let last: string | undefined;

	const stop = (): void => {
		if (timer) clearInterval(timer);
		timer = undefined;
		last = undefined;
	};

	pi.on("session_start", (_event, ctx) => {
		stop();
		const publish = (): void => {
			const next = describe(ctx);
			if (next === last) return;
			last = next;
			ctx.ui.setStatus(KEY, next);
		};
		publish();
		timer = setInterval(publish, POLL_MS);
		timer.unref?.();
	});

	pi.on("session_shutdown", () => stop());
}
