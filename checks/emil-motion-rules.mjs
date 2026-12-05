import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";

export const CURVES = {
	easeOut: [0.23, 1, 0.32, 1],
	easeInOut: [0.77, 0, 0.175, 1],
	easeDrawer: [0.32, 0.72, 0, 1],
};

export const LIMITS = {
	blurMaxPx: 20,
	springBounceMin: 0.1,
	springBounceMax: 0.3,
	dismissVelocity: 0.11,
	inputFontMinPx: 16,
};

export const PACK_FILES = [
	".agents/skills/animate/SKILL.md",
	".agents/skills/animate/RECIPES.md",
	".agents/skills/break-ui/SKILL.md",
	".agents/skills/break-ui/CATALOG.md",
	".agents/skills/emil-design-eng/SKILL.md",
	".agents/skills/find-animation-opportunities/SKILL.md",
	".agents/skills/mobile-native/SKILL.md",
	".agents/skills/pick-ui-library/SKILL.md",
	".agents/skills/prototype/SKILL.md",
	".agents/skills/prototype/PICKER.md",
	".agents/skills/review-animations/SKILL.md",
	".agents/skills/review-animations/STANDARDS.md",
];

const LAYOUT_PROPS = new Set([
	"width",
	"height",
	"min-width",
	"max-width",
	"min-height",
	"max-height",
	"margin",
	"margin-top",
	"margin-right",
	"margin-bottom",
	"margin-left",
	"margin-block",
	"margin-inline",
	"padding",
	"padding-top",
	"padding-right",
	"padding-bottom",
	"padding-left",
	"padding-block",
	"padding-inline",
	"padding-block-start",
	"padding-block-end",
	"padding-inline-start",
	"padding-inline-end",
	"margin-block-start",
	"margin-block-end",
	"margin-inline-start",
	"margin-inline-end",
	"top",
	"left",
	"right",
	"bottom",
	"inset",
	"inset-block",
	"inset-inline",
	"inset-block-start",
	"inset-block-end",
	"inset-inline-start",
	"inset-inline-end",
	"block-size",
	"inline-size",
	"min-block-size",
	"max-block-size",
	"min-inline-size",
	"max-inline-size",
]);

const WEAK_EASING = new Set(["ease-out", "ease-in-out"]);
const TIME = /^-?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?m?s$/i;
const NUM = String.raw`-?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?`;
const MOTION_PROPS = [
	"animate",
	"initial",
	"exit",
	"whileHover",
	"whileTap",
	"whileFocus",
	"whileInView",
	"whileDrag",
];
const SOURCE_EXTS = new Set([
	".css",
	".scss",
	".tsx",
	".ts",
	".jsx",
	".js",
	".html",
	".vue",
	".svelte",
]);
const STYLE_EXTS = new Set([".css", ".scss"]);

function lineAt(text, index) {
	let line = 1;
	for (let i = 0; i < index && i < text.length; i++) {
		if (text[i] === "\n") line += 1;
	}
	return line;
}

function stripComments(source) {
	let out = "";
	let i = 0;
	let quote = null;
	let paren = 0;
	while (i < source.length) {
		const c = source[i];
		const next = source[i + 1];
		if (quote) {
			out += c;
			if (c === "\\") {
				const escaped = source[i + 1];
				if (escaped !== undefined) {
					out += escaped;
					i += 2;
					continue;
				}
			}
			if (c === quote) quote = null;
			i += 1;
			continue;
		}
		if (c === '"' || c === "'" || c === "`") {
			quote = c;
			out += c;
			i += 1;
			continue;
		}
		if (c === "/" && next === "*") {
			const end = source.indexOf("*/", i + 2);
			const stop = end < 0 ? source.length : end + 2;
			for (let j = i; j < stop; j++) out += source[j] === "\n" ? "\n" : " ";
			i = stop;
			continue;
		}
		if (c === "/" && next === "/" && paren === 0) {
			while (i < source.length && source[i] !== "\n") {
				out += " ";
				i += 1;
			}
			continue;
		}
		if (c === "(") paren += 1;
		else if (c === ")" && paren > 0) paren -= 1;
		out += c;
		i += 1;
	}
	return out;
}

function isZero(value) {
	return Math.abs(value) < 1e-9;
}

function curveAllowed(nums) {
	return Object.values(CURVES).some((curve) =>
		curve.every((part, index) => Math.abs(part - nums[index]) < 1e-9),
	);
}

function splitCommas(value) {
	const parts = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < value.length; i++) {
		const c = value[i];
		if (c === "(") depth += 1;
		else if (c === ")") depth -= 1;
		else if (c === "," && depth === 0) {
			parts.push(value.slice(start, i));
			start = i + 1;
		}
	}
	parts.push(value.slice(start));
	return parts;
}

function isTimingToken(token) {
	const name = token.toLowerCase();
	return (
		name === "ease" ||
		name === "linear" ||
		name === "ease-in" ||
		WEAK_EASING.has(name) ||
		name === "step-start" ||
		name === "step-end" ||
		name.startsWith("cubic-bezier(") ||
		name.startsWith("steps(") ||
		name.startsWith("var(")
	);
}

function push(findings, rule, line, detail) {
	findings.push({ rule, line, detail });
}

function bezierNumbers(text, findings) {
	const re = new RegExp(
		String.raw`cubic-bezier\(\s*(${NUM})\s*,\s*(${NUM})\s*,\s*(${NUM})\s*,\s*(${NUM})\s*\)`,
		"gi",
	);
	let match = re.exec(text);
	while (match) {
		const nums = match.slice(1, 5).map(Number);
		if (nums.some((n) => Number.isNaN(n)) || !curveAllowed(nums)) {
			push(findings, "off-list-bezier", lineAt(text, match.index), match[0]);
		}
		match = re.exec(text);
	}
	const ease = new RegExp(
		String.raw`\bease\s*:\s*\[\s*(${NUM})\s*,\s*(${NUM})\s*,\s*(${NUM})\s*,\s*(${NUM})\s*\]`,
		"g",
	);
	match = ease.exec(text);
	while (match) {
		const nums = match.slice(1, 5).map(Number);
		if (nums.some((n) => Number.isNaN(n)) || !curveAllowed(nums)) {
			push(findings, "off-list-bezier", lineAt(text, match.index), match[0]);
		}
		match = ease.exec(text);
	}
}

function scanScale(text, findings) {
	const re = /(?<![-\w])scale(?:3d|x|y)?\(\s*([^)]*)\)/gi;
	let match = re.exec(text);
	while (match) {
		const nums = [...match[1].matchAll(new RegExp(NUM, "gi"))].map((part) => Number(part[0]));
		if (nums.some((n) => !Number.isNaN(n) && isZero(n))) {
			push(findings, "no-scale-zero", lineAt(text, match.index), match[0]);
		}
		match = re.exec(text);
	}
	const prop = new RegExp(String.raw`(?<![-\w])scale\s*:\s*([^;}{]+)`, "gi");
	match = prop.exec(text);
	while (match) {
		const nums = [...match[1].matchAll(new RegExp(NUM, "gi"))].map((part) => Number(part[0]));
		if (nums.some((n) => !Number.isNaN(n) && isZero(n))) {
			push(findings, "no-scale-zero", lineAt(text, match.index), match[0].trim());
		}
		match = prop.exec(text);
	}
}

function scanZoomLock(text, findings) {
	const scalable = /user-scalable\s*=\s*["']?(?:no|0)["']?/gi;
	let match = scalable.exec(text);
	while (match) {
		push(findings, "no-zoom-lock", lineAt(text, match.index), match[0]);
		match = scalable.exec(text);
	}
	const maxScale = /maximum-scale\s*=\s*["']?([0-9.]+)["']?/gi;
	match = maxScale.exec(text);
	while (match) {
		const value = Number(match[1]);
		if (!Number.isNaN(value) && value <= 1) {
			push(findings, "no-zoom-lock", lineAt(text, match.index), match[0]);
		}
		match = maxScale.exec(text);
	}
}

function scanBounce(text, findings) {
	const re = /\bbounce\s*:\s*(-?[0-9.]+)/g;
	let match = re.exec(text);
	while (match) {
		const value = Number(match[1]);
		const outOfBand =
			!isZero(value) &&
			(value < LIMITS.springBounceMin || value > LIMITS.springBounceMax);
		if (outOfBand) {
			push(findings, "spring-bounce", lineAt(text, match.index), match[0]);
		}
		match = re.exec(text);
	}
}

function scanBlur(text, findings) {
	const forms = [/blur\(\s*([0-9.]+)px\s*\)/gi, /blur-\[([0-9.]+)px\]/gi];
	for (const re of forms) {
		let match = re.exec(text);
		while (match) {
			if (Number(match[1]) > LIMITS.blurMaxPx) {
				push(findings, "blur-cap", lineAt(text, match.index), match[0]);
			}
			match = re.exec(text);
		}
	}
}

function lineHasAllow(raw, index) {
	const line = raw.split("\n")[lineAt(raw, index) - 1] ?? "";
	return line.includes("emil-allow-layout");
}

function scanTailwindTransition(text, raw, findings) {
	if (/(?:^|[^\w-])transition-all(?:[^\w-]|$)/.test(text)) {
		const index = text.search(/(?:^|[^\w-])transition-all(?:[^\w-]|$)/);
		push(findings, "no-transition-all", lineAt(text, index), "transition-all");
	}
	const re = /transition-\[([^\]]+)\]/g;
	let match = re.exec(text);
	while (match) {
		const allowed = lineHasAllow(raw, match.index);
		const props = match[1].split(",").map((part) => part.trim().toLowerCase());
		for (const prop of props) {
			if (prop === "all") {
				push(findings, "no-transition-all", lineAt(text, match.index), match[0]);
			} else if (LAYOUT_PROPS.has(prop) && !allowed) {
				push(findings, "no-layout-transition", lineAt(text, match.index), match[0]);
			}
		}
		match = re.exec(text);
	}
}

function matchBrace(source, openIndex) {
	let depth = 0;
	let quote = null;
	for (let i = openIndex; i < source.length; i++) {
		const c = source[i];
		if (quote) {
			if (c === "\\") {
				i += 1;
				continue;
			}
			if (c === quote) quote = null;
			continue;
		}
		if (c === '"' || c === "'" || c === "`") {
			quote = c;
			continue;
		}
		if (c === "{") depth += 1;
		else if (c === "}") {
			depth -= 1;
			if (depth === 0) return i;
		}
	}
	return -1;
}

function scanMotionShorthand(text, findings) {
	const re = new RegExp(String.raw`\b(?:${MOTION_PROPS.join("|")})\s*=\s*\{`, "g");
	let match = re.exec(text);
	while (match) {
		const open = match.index + match[0].length - 1;
		const close = matchBrace(text, open);
		if (close < 0) break;
		const body = text.slice(open, close + 1);
		const key = body.match(/(?:^|[{,])\s*(x|y|scale)\s*:/);
		if (key) {
			push(findings, "no-motion-shorthand", lineAt(text, match.index), key[1]);
		}
		re.lastIndex = close + 1;
		match = re.exec(text);
	}
}

function scanQuotedEasing(text, findings) {
	const weak = /["'](ease-out|ease-in-out|easeInOut|easeOut)["']/g;
	let match = weak.exec(text);
	while (match) {
		push(findings, "no-weak-easing", lineAt(text, match.index), match[0]);
		match = weak.exec(text);
	}
	const easeIn = /["'](ease-in|easeIn)["']/g;
	match = easeIn.exec(text);
	while (match) {
		push(findings, "no-ease-in", lineAt(text, match.index), match[0]);
		match = easeIn.exec(text);
	}
}

function declarationAllowsLayout(raw, start, end) {
	const startLine = lineAt(raw, start);
	const endLine = lineAt(raw, end);
	const lines = raw.split("\n");
	for (let n = startLine; n <= endLine; n++) {
		if (lines[n - 1]?.includes("emil-allow-layout")) return true;
	}
	return false;
}

function flagEasingToken(token, findings, line) {
	const name = token.toLowerCase().replace(/,$/, "");
	if (name === "ease-in") {
		push(findings, "no-ease-in", line, token);
		return;
	}
	if (WEAK_EASING.has(name)) push(findings, "no-weak-easing", line, token);
}

function transitionProperty(tokens) {
	const idents = [];
	for (const token of tokens) {
		const name = token.toLowerCase();
		if (name === "none" || TIME.test(name) || isTimingToken(name)) continue;
		idents.push(name);
	}
	return idents[0] ?? null;
}

function inspectTransition(body, bodyStart, raw, findings) {
	const re = /(?<![-\w])(?:transition-timing-function|transition-property|transition)\s*:/gi;
	let match = re.exec(body);
	while (match) {
		const valueStart = match.index + match[0].length;
		let depth = 0;
		let quote = null;
		let end = valueStart;
		while (end < body.length) {
			const c = body[end];
			if (quote) {
				if (c === "\\") {
					end += 2;
					continue;
				}
				if (c === quote) quote = null;
				end += 1;
				continue;
			}
			if (c === '"' || c === "'") {
				quote = c;
				end += 1;
				continue;
			}
			if (c === "(") depth += 1;
			else if (c === ")") depth -= 1;
			else if (depth === 0 && (c === ";" || c === "}")) break;
			end += 1;
		}
		const value = body.slice(valueStart, end);
		const absStart = bodyStart + match.index;
		const absEnd = bodyStart + end;
		const line = lineAt(raw, absStart);
		const allowed = declarationAllowsLayout(raw, absStart, absEnd);
		const keyword = match[0].replace(/\s*:$/, "").toLowerCase();
		if (keyword === "transition-timing-function") {
			for (const token of value.trim().split(/\s+/).filter(Boolean)) {
				flagEasingToken(token, findings, line);
			}
		} else if (keyword === "transition-property") {
			for (const part of splitCommas(value)) {
				const prop = part.trim().split(/\s+/)[0]?.toLowerCase();
				if (prop === "all") push(findings, "no-transition-all", line, "transition-property: all");
				else if (prop && LAYOUT_PROPS.has(prop) && !allowed) {
					push(findings, "no-layout-transition", line, prop);
				}
			}
		} else {
			for (const part of splitCommas(value)) {
				const tokens = part.trim().split(/\s+/).filter(Boolean);
				if (tokens.length === 0) continue;
				const prop = transitionProperty(tokens);
				const namesSomething = tokens.some((token) => token.toLowerCase() !== "none");
				if ((prop === null && namesSomething) || prop === "all") {
					push(findings, "no-transition-all", line, part.trim());
				} else if (prop && LAYOUT_PROPS.has(prop) && !allowed) {
					push(findings, "no-layout-transition", line, prop);
				}
				for (const token of tokens) flagEasingToken(token, findings, line);
			}
		}
		match = re.exec(body);
	}
}

function inspectAnimation(body, findings, line) {
	const re = /(?<![-\w])(?:animation-timing-function|animation)\s*:/gi;
	let match = re.exec(body);
	while (match) {
		const valueStart = match.index + match[0].length;
		let end = valueStart;
		while (end < body.length && body[end] !== ";" && body[end] !== "}") end += 1;
		for (const part of splitCommas(body.slice(valueStart, end))) {
			for (const token of part.trim().split(/\s+/).filter(Boolean)) {
				flagEasingToken(token, findings, line);
			}
		}
		match = re.exec(body);
	}
}

function selectorSubject(piece) {
	const compounds = piece.trim().split(/\s*[>+~]\s*|\s+/).filter(Boolean);
	return compounds[compounds.length - 1] ?? "";
}

function selectorSetsControlFont(selector) {
	return selector.split(",").some((part) => {
		const subject = selectorSubject(part);
		if (subject.includes("::")) return false;
		return /^(input|textarea|select)(?![\w-])/i.test(subject);
	});
}

function selectorHasBody(selector) {
	return selector.split(",").some((part) => /^body(?![\w-])/i.test(selectorSubject(part)));
}

function ruleMovesTransform(body) {
	return /(?<![-\w])(?:transition-property|transition)\s*:[^;]*\btransform\b/i.test(body);
}

function scanStylesheet(filename, raw, findings, options) {
	const css = stripComments(raw);
	const stack = [];
	let preludeStart = 0;
	let moves = false;
	let quote = null;

	function hoverGated() {
		return stack.some((frame) => frame.kind === "media" && frame.hoverOk);
	}

	for (let i = 0; i < css.length; i++) {
		const c = css[i];
		if (quote) {
			if (c === "\\") {
				i += 1;
				continue;
			}
			if (c === quote) quote = null;
			continue;
		}
		if (c === '"' || c === "'") {
			quote = c;
			continue;
		}
		if (c !== "{" && c !== "}") continue;
		if (c === "{") {
			const prelude = css.slice(preludeStart, i);
			const line = lineAt(css, preludeStart);
			if (/@media\b/i.test(prelude)) {
				stack.push({
					kind: "media",
					hoverOk: splitCommas(prelude).every(
						(query) => /hover\s*:\s*hover/i.test(query) && /pointer\s*:\s*fine/i.test(query),
					),
				});
			} else if (/@keyframes\b/i.test(prelude)) {
				stack.push({ kind: "keyframes", bodyStart: i + 1 });
			} else if (/^\s*@/.test(prelude)) {
				stack.push({ kind: "other" });
			} else {
				stack.push({
					kind: "rule",
					line,
					selector: prelude.trim(),
					bodyStart: i + 1,
				});
			}
			preludeStart = i + 1;
			continue;
		}
		const frame = stack.pop();
		if (!frame) {
			preludeStart = i + 1;
			continue;
		}
		const body = css.slice(frame.bodyStart ?? preludeStart, i);
		if (frame.kind === "keyframes" && /\btransform\s*:/i.test(body)) moves = true;
		if (frame.kind === "rule") {
			if (frame.selector.toLowerCase().includes(":hover") && !hoverGated()) {
				push(findings, "ungated-hover", frame.line, frame.selector);
			}
			inspectTransition(body, frame.bodyStart, raw, findings);
			inspectAnimation(body, findings, frame.line);
			if (ruleMovesTransform(body)) moves = true;
			if (selectorSetsControlFont(frame.selector)) {
				const font = body.match(/font-size\s*:\s*([0-9.]+)px/i);
				if (font && Number(font[1]) < LIMITS.inputFontMinPx) {
					push(findings, "input-font-size", frame.line, font[0]);
				}
			}
			if (selectorHasBody(frame.selector) && /user-select\s*:\s*none/i.test(body)) {
				push(findings, "no-user-select-body", frame.line, "user-select: none");
			}
		}
		preludeStart = i + 1;
	}

	if (moves && !options.fragment && !/prefers-reduced-motion|useReducedMotion/.test(css)) {
		push(
			findings,
			"needs-reduced-motion",
			1,
			"transform animation without prefers-reduced-motion or useReducedMotion",
		);
	}
	return findings;
}

function scanThemeColor(text, findings) {
	const tags = [...text.matchAll(/<meta\b[^>]*>/gi)].filter((match) => /theme-color/i.test(match[0]));
	if (tags.length === 0) return;
	const schemes = new Set();
	for (const match of tags) {
		const media = match[0].match(/\bmedia\s*=\s*["']([^"']*)["']/i);
		const scheme = media?.[1].match(/prefers-color-scheme\s*:\s*(dark|light)/i);
		if (!scheme) {
			push(
				findings,
				"theme-color-schemes",
				lineAt(text, match.index),
				"theme-color without prefers-color-scheme",
			);
			continue;
		}
		schemes.add(scheme[1].toLowerCase());
	}
	if (schemes.size > 0 && (!schemes.has("light") || !schemes.has("dark"))) {
		push(
			findings,
			"theme-color-schemes",
			lineAt(text, tags[0].index),
			"theme-color needs both light and dark",
		);
	}
}

function extractStyleBlocks(raw) {
	const blocks = [];
	const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
	let match = re.exec(raw);
	while (match) {
		const contentStart = match.index + match[0].indexOf(">") + 1;
		blocks.push({ css: match[1], line: lineAt(raw, contentStart) });
		match = re.exec(raw);
	}
	return blocks;
}

/**
 * @param {string} filename
 * @param {string} source
 * @param {{ fragment?: boolean }} [options]
 * @returns {{ rule: string, line: number, detail: string }[]}
 */
export function lintText(filename, source, options = {}) {
	const findings = [];
	const stripped = stripComments(source);
	const ext = extname(filename);
	bezierNumbers(stripped, findings);
	scanScale(stripped, findings);
	scanZoomLock(stripped, findings);
	scanBounce(stripped, findings);
	scanBlur(stripped, findings);
	scanTailwindTransition(stripped, source, findings);
	scanMotionShorthand(stripped, findings);
	scanQuotedEasing(stripped, findings);
	if (stripped.includes("dangerouslySetInnerHTML")) {
		push(
			findings,
			"no-raw-html",
			lineAt(stripped, stripped.indexOf("dangerouslySetInnerHTML")),
			"dangerouslySetInnerHTML",
		);
	}
	scanThemeColor(stripped, findings);
	if (STYLE_EXTS.has(ext)) scanStylesheet(filename, source, findings, options);
	else if (ext === ".html" || ext === ".vue" || ext === ".svelte") {
		for (const block of extractStyleBlocks(source)) {
			const before = findings.length;
			scanStylesheet(filename, block.css, findings, options);
			for (let i = before; i < findings.length; i++) {
				findings[i].line += block.line - 1;
			}
		}
	}
	return findings;
}

function walk(dir, out) {
	for (const name of readdirSync(dir)) {
		if (name === "node_modules" || name === "dist") continue;
		const path = join(dir, name);
		if (statSync(path).isDirectory()) walk(path, out);
		else if (SOURCE_EXTS.has(extname(name))) out.push(path);
	}
	return out;
}

export function scanApps(root) {
	const findings = [];
	for (const path of walk(join(root, "apps"), [])) {
		const source = readFileSync(path, "utf8");
		for (const finding of lintText(path, source)) {
			findings.push({ path, ...finding });
		}
	}
	return findings;
}

export function lintFences(source, path = "fence.md") {
	const findings = [];
	const fence = /```(css|html|js|jsx)\n([\s\S]*?)```/g;
	let match = fence.exec(source);
	while (match) {
		const lang = match[1];
		const filename =
			lang === "css" ? "fragment.css" : lang === "html" ? "fragment.html" : "fragment.jsx";
		const contentStart = match.index + match[0].indexOf("\n") + 1;
		const base = lineAt(source, contentStart);
		for (const finding of lintText(filename, match[2], { fragment: true })) {
			findings.push({ path, ...finding, line: base + finding.line - 1 });
		}
		match = fence.exec(source);
	}
	return findings;
}

export function scanPackFences(root) {
	const findings = [];
	for (const rel of PACK_FILES) {
		const source = readFileSync(join(root, rel), "utf8");
		findings.push(...lintFences(source, rel));
	}
	return findings;
}

function format(findings) {
	return findings
		.map((finding) => `${finding.path}:${finding.line} ${finding.rule} ${finding.detail}`)
		.join("\n");
}

function main() {
	const root = process.cwd();
	const findings = [...scanApps(root), ...scanPackFences(root)];
	if (findings.length === 0) {
		process.stdout.write("emil motion rules: clean\n");
		return 0;
	}
	process.stderr.write(`${format(findings)}\n`);
	return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.exit(main());
}
