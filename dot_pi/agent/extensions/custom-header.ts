/**
 * Custom Header Extension — compact π + 派 wordmark
 *
 * Replaces pi's built-in startup header with a compact 4-row block-art wordmark:
 * a serif π (Greek pi) next to the Chinese character 派 (pài — the sound of
 * "pi"). The three colors are pi's brand trio in a left-to-right band: π in
 * coral, 派's water radical (氵) in blue, the rest of 派 in yellow — flat and
 * low-saturation, held constant across themes the way the built-in logo is.
 *
 * The glyphs are pre-rasterized block art (▀ ▄ █), so they need no font or
 * image support at runtime; only UTF-8 and a truecolor or 256-color terminal.
 * π is set in Charter (serif) and 派 in PingFang SC (sans), so the two glyphs
 * read as different type voices.
 *
 * Commands:
 *   /big-header      re-install the banner (after /builtin-header)
 *   /builtin-header  restore pi's built-in header with keybinding hints
 */

import type { ExtensionAPI, ExtensionContext, Theme } from "@earendil-works/pi-coding-agent";
import { VERSION } from "@earendil-works/pi-coding-agent";
import { type Color, rgbColor, truncateToWidth } from "@earendil-works/pi-tui";

// --- ART ---------------------------------------------------------------
// Rasterized from Charter (π) and PingFang SC (派) at 8 px tall and reduced to
// upper/lower half blocks. Both arrays are padded to a fixed width so the two
// columns line up and each row can be colored cell by cell.

const PI_ART: readonly string[] = [
	"▄▀▀█▀▀█▀▀",
	"   █  █  ",
	"  ▄   █  ",
	"█▄▀   █▄▄",
];

const CHAR_ART: readonly string[] = [
	"▀▄ ▄ ▀▀ ",
	"▀▄  █▀▀ ",
	" ▄▄ █ █",
	"▄ █ █  ▄",
];

const GAP = "  ";
const PI_WIDTH = Math.max(...PI_ART.map((line) => line.length));
const CHAR_WIDTH = Math.max(...CHAR_ART.map((line) => line.length));
const ROWS = Math.max(PI_ART.length, CHAR_ART.length);
const BANNER_WIDTH = PI_WIDTH + GAP.length + CHAR_WIDTH;

/** Columns of 派 left of this one are the 氵 water radical (blue), the rest yellow. */
const CHAR_RADICAL_WIDTH = 3;

// --- COLOR -------------------------------------------------------------
// pi's three brand colors, lifted verbatim from the built-in logo
// (components/pi-logo.ts): coral, blue, yellow. Low saturation, fixed across
// themes, no gradient — the same flat treatment as the logo itself.
const BRAND = {
	coral: rgbColor(228, 138, 122),
	blue: rgbColor(79, 142, 179),
	yellow: rgbColor(234, 182, 93),
} as const;

function paint(cells: string, theme: Theme): string {
	const parts: string[] = [];
	let pending = "";
	let pendingColor: Color | undefined;

	const flush = (): void => {
		if (!pending || !pendingColor) return;
		parts.push(theme.style(pending, { fg: pendingColor, bold: true }));
		pending = "";
	};

	for (let col = 0; col < cells.length; col++) {
		const ch = cells[col];
		if (ch === " ") {
			flush();
			parts.push(" ");
			pendingColor = undefined;
			continue;
		}
		const color =
			col < PI_WIDTH
				? BRAND.coral
				: col - PI_WIDTH - GAP.length < CHAR_RADICAL_WIDTH
					? BRAND.blue
					: BRAND.yellow;
		// Batch neighbors of the same color so each line carries a handful of
		// escape sequences instead of one per block.
		if (pending && color !== pendingColor) flush();
		pendingColor = color;
		pending += ch;
	}
	flush();
	return parts.join("");
}

// --- BANNER ------------------------------------------------------------

/** π and 派 are the same height; the pad is 0 but kept for symmetry. */
const PI_TOP_PAD = ROWS - PI_ART.length;

function buildBanner(theme: Theme): string[] {
	const lines: string[] = [];

	for (let row = 0; row < ROWS; row++) {
		const piRow = PI_ART[row - PI_TOP_PAD];
		const piCells = (piRow ?? "").padEnd(PI_WIDTH, " ");
		const charCells = (CHAR_ART[row] ?? "").padEnd(CHAR_WIDTH, " ");
		lines.push(paint(`${piCells}${GAP}${charCells}`, theme));
	}

	const tagline = `  ${theme.fg("dim", `pi coding agent v${VERSION}`)}`;
	lines.push("");
	lines.push(tagline);

	return lines;
}

/** Two compact lines for terminals too narrow to hold the block art. */
function buildCompactBanner(theme: Theme, width: number): string[] {
	const title = `${theme.style("π", { fg: BRAND.coral, bold: true })} ${theme.style("派", { fg: BRAND.yellow, bold: true })}`;
	const tagline = theme.fg("dim", `pi coding agent v${VERSION}`);

	return [truncateToWidth(title, width), truncateToWidth(tagline, width)];
}

// --- COMPONENT ---------------------------------------------------------

type Cache = { key: string; lines: string[] };

function createHeader(theme: Theme) {
	let cache: Cache | undefined;

	return {
		render(width: number): string[] {
			const key = `${width}:${theme.name ?? ""}:${theme.getColorMode()}`;
			if (cache && cache.key === key) return cache.lines;

			const lines =
				width < BANNER_WIDTH + 4 ? buildCompactBanner(theme, width) : buildBanner(theme).map((line) => truncateToWidth(line, width));

			cache = { key, lines };
			return lines;
		},
		invalidate(): void {
			cache = undefined;
		},
	};
}

// --- WIRING ------------------------------------------------------------

function installHeader(ctx: ExtensionContext): void {
	if (ctx.mode !== "tui") return;
	ctx.ui.setHeader((_tui, theme) => createHeader(theme));
}

export default function (pi: ExtensionAPI) {
	// Session start is where the header slot is available; it also re-runs after
	// /clear and /reload, so the banner comes back on its own.
	pi.on("session_start", async (_event, ctx) => {
		installHeader(ctx);
	});

	pi.registerCommand("big-header", {
		description: "Show the big colorful π 派 header",
		handler: async (_args, ctx) => {
			installHeader(ctx);
			ctx.ui.notify("π 派 header installed", "info");
		},
	});

	pi.registerCommand("builtin-header", {
		description: "Restore the built-in header with keybinding hints",
		handler: async (_args, ctx) => {
			ctx.ui.setHeader(undefined);
			ctx.ui.notify("Built-in header restored", "info");
		},
	});
}
