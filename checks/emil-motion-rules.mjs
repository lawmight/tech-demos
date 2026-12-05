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
	"top",
	"left",
	"right",
	"bottom",
	"inset",
]);

const WEAK_EASING = new Set(["ease-out", "ease-in-out"]);
const TIME = /^-?[0-9.]+m?s$/;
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
		if (c === "/" && next === "/") {
			while (i < source.length && source[i] !== "\n") {
				out += " ";
				i += 1;
			}
			continue;
		}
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
	return (
		token === "ease" ||
		token === "linear" ||
		token === "ease-in" ||
		WEAK_EASING.has(token) ||
		token === "step-start" ||
		token === "step-end" ||
		token.startsWith("cubic-bezier(") ||
		token.startsWith("steps(")
	);
}

function push(findings, rule, line, detail) {
	findings.push({ rule, line, detail });
}

function scanBeziers(text, findings) {
	const re =
		/cubic-bezier\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*\)/g;
	let match = re.exec(text);
	while (match) {
		const nums = match.slice(1, 5).map(Number);
		if (nums.some((n) => Number.isNaN(n)) || !curveAllowed(nums)) {
			push(findings, "off-list-bezier", lineAt(text, match.index), match[0]);
		}
		match = re.exec(text);
	}
}

function scanScale(text, findings) {
	const re = /scale(?:3d|X|Y)?\(\s*([^)]*)\)/g;
	let match = re.exec(text);
	while (match) {
		const nums = [...match[1].matchAll(/-?[0-9.]+/g)].map((part) => Number(part[0]));
		if (nums.some((n) => !Number.isNaN(n) && isZero(n))) {
			push(findings, "no-scale-zero", lineAt(text, match.index), match[0]);
		}
		match = re.exec(text);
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
	const re = /blur\(\s*([0-9.]+)px\s*\)/g;
	let match = re.exec(text);
	while (match) {
		if (Number(match[1]) > LIMITS.blurMaxPx) {
			push(findings, "blur-cap", lineAt(text, match.index), match[0]);
		}
		match = re.exec(text);
	}
}

function scanTailwindTransition(text, findings) {
	if (/(?:^|[^\w-])transition-all(?:[^\w-]|$)/.test(text)) {
		const index = text.search(/(?:^|[^\w-])transition-all(?:[^\w-]|$)/);
		push(findings, "no-transition-all", lineAt(text, index), "transition-all");
	}
	const re = /transition-\[([^\]]+)\]/g;
	let match = re.exec(text);
	while (match) {
		const props = match[1].split(",").map((part) => part.trim());
		for (const prop of props) {
			if (prop === "all") {
				push(findings, "no-transition-all", lineAt(text, match.index), match[0]);
			} else if (LAYOUT_PROPS.has(prop)) {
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
	if (token === "ease-in") {
		push(findings, "no-ease-in", line, token);
		return;
	}
	if (WEAK_EASING.has(token)) push(findings, "no-weak-easing", line, token);
}

function inspectTransition(body, bodyStart, raw, findings) {
	const re = /(?:transition-property|transition)\s*:/g;
	let match = re.exec(body);
	while (match) {
		const valueStart = match.index + match[0].length;
		let depth = 0;
		let end = valueStart;
		while (end < body.length) {
			const c = body[end];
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
		const propertyDecl = match[0].startsWith("transition-property");
		if (propertyDecl) {
			for (const part of splitCommas(value)) {
				const prop = part.trim().split(/\s+/)[0];
				if (prop === "all") push(findings, "no-transition-all", line, "transition-property: all");
				else if (LAYOUT_PROPS.has(prop) && !allowed) {
					push(findings, "no-layout-transition", line, prop);
				}
			}
		} else {
			for (const part of splitCommas(value)) {
				const tokens = part.trim().split(/\s+/).filter(Boolean);
				if (tokens.length === 0) continue;
				const first = tokens[0];
				const unnamed = first === "all" || TIME.test(first) || isTimingToken(first);
				if (unnamed) push(findings, "no-transition-all", line, part.trim());
				else if (LAYOUT_PROPS.has(first) && !allowed) {
					push(findings, "no-layout-transition", line, first);
				}
				for (const token of tokens) flagEasingToken(token, findings, line);
			}
		}
		match = re.exec(body);
	}
}

function inspectAnimation(body, findings, line) {
	const re = /(?:animation-timing-function|animation)\s*:/g;
	let match = re.exec(body);
	while (match) {
		const valueStart = match.index + match[0].length;
		let end = valueStart;
		while (end < body.length && body[end] !== ";" && body[end] !== "}") end += 1;
		const tokens = body.slice(valueStart, end).trim().split(/\s+/);
		for (const token of tokens) flagEasingToken(token, findings, line);
		match = re.exec(body);
	}
}

function selectorHasControl(selector) {
	return /(^|[^\w.-])(input|textarea|select)(?![\w-])/.test(selector);
}

function selectorHasBody(selector) {
	return /(^|[\s,])body(?=[\s,:.#[]|$)/.test(selector);
}

function ruleMovesTransform(body) {
	return /(?:transition-property|transition)\s*:[^;]*\btransform\b/.test(body);
}

function scanStylesheet(filename, raw, findings, options) {
	const css = stripComments(raw);
	const stack = [];
	let preludeStart = 0;
	let moves = false;

	function hoverGated() {
		return stack.some((frame) => frame.kind === "media" && frame.hoverOk);
	}

	for (let i = 0; i < css.length; i++) {
		const c = css[i];
		if (c !== "{" && c !== "}") continue;
		if (c === "{") {
			const prelude = css.slice(preludeStart, i);
			const line = lineAt(css, preludeStart);
			if (/@media\b/.test(prelude)) {
				stack.push({
					kind: "media",
					hoverOk: prelude.includes("hover: hover") && prelude.includes("pointer: fine"),
				});
			} else if (/@keyframes\b/.test(prelude)) {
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
		if (frame.kind === "keyframes" && /\btransform\s*:/.test(body)) moves = true;
		if (frame.kind === "rule") {
			if (frame.selector.includes(":hover") && !hoverGated()) {
				push(findings, "ungated-hover", frame.line, frame.selector);
			}
			inspectTransition(body, frame.bodyStart, raw, findings);
			inspectAnimation(body, findings, frame.line);
			if (ruleMovesTransform(body)) moves = true;
			if (selectorHasControl(frame.selector)) {
				const font = body.match(/font-size\s*:\s*([0-9.]+)px/);
				if (font && Number(font[1]) < LIMITS.inputFontMinPx) {
					push(findings, "input-font-size", frame.line, font[0]);
				}
			}
			if (selectorHasBody(frame.selector) && /user-select\s*:\s*none/.test(body)) {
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

function extractStyleBlocks(raw) {
	const blocks = [];
	const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
	let match = re.exec(raw);
	while (match) {
		blocks.push(match[1]);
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
	scanBeziers(stripped, findings);
	scanScale(stripped, findings);
	scanZoomLock(stripped, findings);
	scanBounce(stripped, findings);
	scanBlur(stripped, findings);
	scanTailwindTransition(stripped, findings);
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
	if (/theme-color/i.test(stripped) && !/prefers-color-scheme/i.test(stripped)) {
		push(
			findings,
			"theme-color-schemes",
			lineAt(stripped, stripped.search(/theme-color/i)),
			"theme-color without prefers-color-scheme",
		);
	}
	if (STYLE_EXTS.has(ext)) scanStylesheet(filename, source, findings, options);
	else if (ext === ".html" || ext === ".vue" || ext === ".svelte") {
		for (const block of extractStyleBlocks(source)) {
			scanStylesheet(filename, block, findings, options);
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

export function scanPackFences(root) {
	const findings = [];
	const fence = /```(css|html|js|jsx)\n([\s\S]*?)```/g;
	for (const rel of PACK_FILES) {
		const source = readFileSync(join(root, rel), "utf8");
		let match = fence.exec(source);
		while (match) {
			const lang = match[1];
			const filename =
				lang === "css" ? "fragment.css" : lang === "html" ? "fragment.html" : "fragment.jsx";
			for (const finding of lintText(filename, match[2], { fragment: true })) {
				findings.push({ path: rel, ...finding });
			}
			match = fence.exec(source);
		}
		fence.lastIndex = 0;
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
