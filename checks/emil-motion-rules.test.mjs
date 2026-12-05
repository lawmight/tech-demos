import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
	CURVES,
	LIMITS,
	PACK_FILES,
	lintFences,
	lintText,
	scanApps,
	scanPackFences,
} from "./emil-motion-rules.mjs";

function rules(filename, source, options) {
	return lintText(filename, source, options).map((finding) => finding.rule);
}

function css(source) {
	return rules("a.css", source, { fragment: true });
}

test("flags each mechanical ban and lets the legal form through", () => {
	assert.deepEqual(css(".a { transition: all 200ms; }"), ["no-transition-all"]);
	assert.deepEqual(css(".a { transition: 200ms linear; }"), ["no-transition-all"]);
	assert.deepEqual(css(".a { transition-property: all; }"), ["no-transition-all"]);
	assert.ok(rules("a.tsx", '<div className="transition-all" />').includes("no-transition-all"));
	assert.ok(
		rules("a.tsx", '<div className="transition-[height]" />').includes("no-layout-transition"),
	);

	assert.deepEqual(css(".a { transition: height 200ms linear; }"), ["no-layout-transition"]);
	assert.deepEqual(
		css(".a { transition: height 200ms linear; /* emil-allow-layout */ }"),
		[],
	);
	assert.deepEqual(
		css(".a { transition: transform 160ms linear, opacity 160ms linear; }"),
		[],
	);

	assert.deepEqual(css(".a { transition: transform 160ms ease-in; }"), ["no-ease-in"]);
	assert.deepEqual(css(".a { transition: transform 160ms ease-in-out; }"), ["no-weak-easing"]);
	assert.deepEqual(css(".a { transition: transform 160ms ease-out; }"), ["no-weak-easing"]);
	assert.deepEqual(css(".a { transition: transform 160ms var(--ease-out); }"), []);
	assert.deepEqual(rules("a.jsx", 'const ease = "ease-in";'), ["no-ease-in"]);
	assert.deepEqual(rules("a.jsx", 'const ease = "easeInOut";'), ["no-weak-easing"]);
	assert.deepEqual(css(".a { transition: opacity 160ms ease; }"), []);
	assert.deepEqual(css(".a { transition: transform 2s linear; }"), []);

	const badBezier = css(".a { transition: transform 160ms cubic-bezier(0.4, 0, 0.2, 1); }");
	assert.ok(badBezier.includes("off-list-bezier"));
	const good = `cubic-bezier(${CURVES.easeOut.join(", ")})`;
	assert.deepEqual(css(`.a { transition: transform 160ms ${good}; }`), []);

	assert.ok(css(".a { transform: scale(0); }").includes("no-scale-zero"));
	assert.ok(css(".a { transform: scale(0, 1); }").includes("no-scale-zero"));
	assert.ok(css(".a { transform: scaleX(0); }").includes("no-scale-zero"));
	assert.deepEqual(css(".a { transform: scale(0.95); }"), []);
	assert.deepEqual(css(".a { transform: scale(0.97); }"), []);

	assert.deepEqual(css(".a:hover { transform: scale(1.02); }"), ["ungated-hover"]);
	assert.deepEqual(
		css("@media (hover: hover) and (pointer: fine) { .a:hover { background: red; } }"),
		[],
	);
	assert.ok(css("@media (hover: hover) { .a:hover { color: red; } }").includes("ungated-hover"));

	assert.deepEqual(
		rules("a.css", ".a { transition: transform 160ms linear; }"),
		["needs-reduced-motion"],
	);
	assert.deepEqual(
		rules("a.css", ".a { transition: transform 160ms linear; } @media (prefers-reduced-motion: reduce) { .a { transition: none; } }"),
		[],
	);
	assert.deepEqual(
		rules("a.css", ".a { transition: transform 160ms linear; }", { fragment: true }),
		[],
	);
	assert.deepEqual(
		rules("a.css", "@keyframes in { to { transform: none; } } .a { animation: in 200ms linear; }"),
		["needs-reduced-motion"],
	);
	assert.deepEqual(
		rules("a.css", ".a { transition: opacity 160ms linear; transform: translateX(-50%); }"),
		[],
	);

	assert.ok(
		rules("a.html", '<meta name="viewport" content="width=device-width, maximum-scale=1">').includes(
			"no-zoom-lock",
		),
	);
	assert.ok(
		rules("a.html", '<meta name="viewport" content="user-scalable=no">').includes("no-zoom-lock"),
	);
	assert.deepEqual(
		rules("a.html", '<meta name="viewport" content="width=device-width, initial-scale=1">'),
		[],
	);

	assert.deepEqual(
		rules("a.css", "input, textarea { font-size: 14px; }"),
		["input-font-size"],
	);
	assert.deepEqual(rules("a.css", "input { font-size: 16px; }"), []);
	assert.deepEqual(rules("a.css", "button { font-size: 13px; }"), []);

	assert.deepEqual(rules("a.css", "body { user-select: none; }"), ["no-user-select-body"]);
	assert.deepEqual(rules("a.css", "button { user-select: none; }"), []);

	assert.deepEqual(rules("a.jsx", "animate={{ x: 100 }}"), ["no-motion-shorthand"]);
	assert.deepEqual(rules("a.jsx", "whileTap={{ scale: 0.97 }}"), ["no-motion-shorthand"]);
	assert.deepEqual(
		rules("a.jsx", 'animate={{ transform: "translateX(100px)" }}'),
		[],
	);
	assert.deepEqual(rules("a.jsx", "animate={{ rotate: 360 }}"), []);

	assert.deepEqual(rules("a.jsx", "const spring = { type: 'spring', bounce: 0.5 };"), [
		"spring-bounce",
	]);
	assert.deepEqual(rules("a.jsx", "const spring = { bounce: 0.2 };"), []);
	assert.deepEqual(rules("a.jsx", "const spring = { bounce: 0 };"), []);

	assert.deepEqual(css(".a { filter: blur(24px); }"), ["blur-cap"]);
	assert.deepEqual(css(".a { filter: blur(2px); }"), []);

	assert.deepEqual(rules("a.jsx", "dangerouslySetInnerHTML={{ __html: name }}"), [
		"no-raw-html",
	]);

	assert.ok(
		rules("a.html", '<meta name="theme-color" content="#fff">').includes("theme-color-schemes"),
	);
	assert.ok(
		rules(
			"a.html",
			'<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fff">',
		).includes("theme-color-schemes"),
	);
	assert.deepEqual(
		rules(
			"a.html",
			'<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fff"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000">',
		),
		[],
	);
	assert.ok(
		rules(
			"a.html",
			"<style>@media (prefers-color-scheme: dark) {}</style><meta name=\"theme-color\" content=\"#fff\">",
		).includes("theme-color-schemes"),
	);

	assert.deepEqual(css(".a { --button-transition: height 200ms linear; }"), []);
	assert.deepEqual(css(".a { transition-timing-function: ease-out; }"), ["no-weak-easing"]);
	assert.deepEqual(css(".a { transition-timing-function: ease-in; }"), ["no-ease-in"]);
	assert.deepEqual(css(".a { transition: 160ms transform linear; }"), []);
	assert.deepEqual(css(".a { transition: none; }"), []);
	assert.deepEqual(css(".a { transition: margin-block-start 200ms linear; }"), ["no-layout-transition"]);
	assert.deepEqual(css(".a { transition: block-size 200ms linear; }"), ["no-layout-transition"]);
	assert.ok(css(".a { TRANSITION: TRANSFORM 160ms EASE-IN; }").includes("no-ease-in"));
	assert.ok(css('.a { content: "}"; transition: all 200ms linear; }').includes("no-transition-all"));
	assert.deepEqual(
		css("@media (hover:hover) and (pointer:fine) { .a:hover { color: red; } }"),
		[],
	);
	assert.deepEqual(css("input::placeholder { font-size: 12px; }"), []);
	assert.deepEqual(css("input:focus { font-size: 14px; }"), ["input-font-size"]);
	assert.ok(css(".a { scale: 0; }").includes("no-scale-zero"));
	assert.deepEqual(css(".a { scale: 0.97; }"), []);
	assert.ok(css(".a { transform: SCALE(0); }").includes("no-scale-zero"));
	assert.ok(css(".a { transition: transform 160ms cubic-bezier(.4, 0, .2, 1); }").includes("off-list-bezier"));
	assert.ok(rules("a.jsx", "transition={{ ease: [0.4, 0, 0.2, 1] }}").includes("off-list-bezier"));
	assert.deepEqual(rules("a.jsx", `transition={{ ease: [${CURVES.easeOut.join(", ")}] }}`), []);
	assert.ok(rules("a.tsx", '<div className="blur-[24px]" />').includes("blur-cap"));
	assert.deepEqual(
		rules("a.tsx", '<div className="transition-[height]" /> /* emil-allow-layout */'),
		[],
	);
});

test("a fence finding uses the markdown line", () => {
	const findings = lintFences("# title\n\n```css\n.a { transition: all 200ms; }\n```\n");
	assert.equal(findings[0]?.rule, "no-transition-all");
	assert.equal(findings[0]?.line, 4);
});

test("subjects, urls, and media lists", () => {
	assert.ok(
		css(".a { background: url(https://example.test/a.png); transition: all 200ms; }").includes(
			"no-transition-all",
		),
	);
	assert.ok(
		css("@media (hover: hover), (pointer: fine) { .a:hover { color: red; } }").includes(
			"ungated-hover",
		),
	);
	assert.ok(
		css(".a { animation: fade 160ms ease-in, pulse 160ms linear; }").includes("no-ease-in"),
	);
	assert.deepEqual(css("body button { user-select: none; }"), []);
	assert.deepEqual(css("body { user-select: none; }"), ["no-user-select-body"]);
	assert.deepEqual(css("input + label { font-size: 14px; }"), []);
	assert.deepEqual(css("label input { font-size: 14px; }"), ["input-font-size"]);
	const html = "<div></div>\n<style>\n.a { transition: all 200ms; }\n</style>";
	const hit = lintText("a.html", html).find((finding) => finding.rule === "no-transition-all");
	assert.equal(hit?.line, 3);
});

test("comments do not hide a ban or create one", () => {
	assert.deepEqual(
		rules("a.css", ".a { transition: transform 160ms linear; } /* prefers-reduced-motion */"),
		["needs-reduced-motion"],
	);
	assert.deepEqual(css(".a { /* transform: scale(0); */ transform: scale(0.97); }"), []);
});

test("apps currently satisfy the checker", () => {
	const findings = scanApps(process.cwd());
	assert.deepEqual(findings, []);
});

test("curve constants are the only custom beziers", () => {
	assert.deepEqual(CURVES.easeOut, [0.23, 1, 0.32, 1]);
	assert.deepEqual(CURVES.easeInOut, [0.77, 0, 0.175, 1]);
	assert.deepEqual(CURVES.easeDrawer, [0.32, 0.72, 0, 1]);
	assert.equal(LIMITS.dismissVelocity, 0.11);
	assert.equal(LIMITS.blurMaxPx, 20);
	assert.equal(PACK_FILES.length, 12);
});

test("the pack is one ablation unit and its code fences pass", () => {
	for (const rel of PACK_FILES) {
		const text = readFileSync(rel, "utf8");
		const hits = text.match(/ablation_unit:\s*emil-design-pack/g) ?? [];
		assert.equal(hits.length, 1, rel);
	}
	assert.deepEqual(scanPackFences(process.cwd()), []);
});
