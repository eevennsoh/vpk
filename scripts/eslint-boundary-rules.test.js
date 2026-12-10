const assert = require("node:assert/strict");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const test = require("node:test");
const { ESLint } = require("eslint");

const eslint = new ESLint();
const PILOT_FILE = "components/projects/jira-team-eu26/lint-contract-fixture.tsx";

async function designSystemFindings(source, filePath = PILOT_FILE, linter = eslint) {
	const [result] = await linter.lintText(source, { filePath });
	assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
	return result.messages.filter((message) => message.ruleId?.startsWith("shadcn/"));
}

async function ruleFindings(source, filePath, ruleIds) {
	const [result] = await eslint.lintText(source, { filePath });
	assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
	return result.messages
		.filter((message) => ruleIds.includes(message.ruleId))
		.map((message) => ({ line: message.line, message: message.message, ruleId: message.ruleId, severity: message.severity }));
}

const importFindings = (source, filePath) => ruleFindings(source, filePath, ["no-restricted-imports"]);
const syntaxFindings = (source, filePath = "components/projects/demo/lint-contract-fixture.tsx") =>
	ruleFindings(source, filePath, ["no-restricted-syntax"]);

test("button icon sizing does not reach nested logos", async () => {
	const findings = await ruleFindings([
		"const a = \"[&_svg:not([class*='size-'])]:size-3!\";",
		"const b = \"[&>svg]:size-3\";",
		"const c = \"[&_[data-slot=icon]]:size-3\";",
	].join("\n"), "components/ui/button.tsx", ["vpk-button/no-descendant-svg-size"]);
	assert.deepEqual(findings.map(({ line }) => line), [1]);
});

test("search inputs use the shared subtlest magnifier paths", async () => {
	const findings = await syntaxFindings([
		"const a = <InputGroupAddon><SearchIcon /></InputGroupAddon>;",
		"const b = <DropdownMenuSearchField icon={<SearchIcon />} />;",
		"const c = <RichTextCommandMenuSearchField icon={<SearchIcon />} />;",
		"const d = <InputGroupAddon><Icon render={<SearchIcon />} /></InputGroupAddon>;",
		"const e = <InputGroupSearchAddon><SearchIcon /></InputGroupSearchAddon>;",
		"const f = <DropdownMenuSearchField icon={<RovoColorIcon />} />;",
		"const g = <InputGroupAddon><DropdownMenuItem><SearchIcon /></DropdownMenuItem></InputGroupAddon>;",
		"const h = <InputGroupAddon><span><SearchIcon /></span></InputGroupAddon>;",
	].join("\n"));
	assert.deepEqual(findings.map(({ line }) => line), [1, 2, 3, 4, 8]);
	assert.match(findings[0].message, /InputGroupSearchAddon/u);
	assert.match(findings[1].message, /Omit the search icon prop/u);
});

test("Rovo and Studio route internals cannot import each other", async () => {
	const [rovo] = await importFindings(
		'import { X } from "@/components/projects/studio/x";\nexport const value = X;\n',
		"components/projects/rovo/lint-contract-fixture.tsx",
	);
	assert.match(rovo.message, /Rovo project code must not import Studio internals/u);
	const [studio] = await importFindings(
		'import { X } from "@/components/projects/rovo/x";\nexport const value = X;\n',
		"components/projects/studio/lint-contract-fixture.tsx",
	);
	assert.match(studio.message, /Studio project code must not import Rovo route internals/u);
});

test("shared app contexts and shared project code depend on rovo-core instead of route internals", async () => {
	for (const filePath of [
		"app/contexts/lint-contract-fixture.tsx",
		"components/projects/shared/lint-contract-fixture.tsx",
		"components/projects/sidebar-chat/lint-contract-fixture.tsx",
	]) {
		const findings = await importFindings(
			'import { A } from "@/components/projects/rovo/a";\nimport { B } from "@/components/projects/studio/b";\nimport { C } from "@/components/projects/rovo-core/c";\nexport const all = [A, B, C];\n',
			filePath,
		);
		assert.deepEqual(findings.map(({ line }) => line), [1, 2], filePath);
		assert.match(findings[0].message, /Shared app context and shared project code must not depend on route internals/u);
	}
});

test("rovo-core cannot import the routes it serves or sidebar-chat, but keeps its own and shared imports", async () => {
	const findings = await importFindings(
		[
			'import { A } from "@/components/projects/rovo/a";',
			'import { B } from "@/components/projects/studio/b";',
			'import { C } from "@/components/projects/sidebar-chat/c";',
			'import { D } from "@/components/projects/rovo-core/lib/d";',
			'import { E } from "@/components/projects/shared/e";',
			'import { F } from "@/lib/f";',
			"export const all = [A, B, C, D, E, F];",
		].join("\n"),
		"components/projects/rovo-core/lib/lint-contract-fixture.ts",
	);
	assert.deepEqual(findings.map(({ line }) => line), [1, 2, 3]);
	for (const finding of findings) {
		assert.match(finding.message, /rovo-core is shared by the Rovo and Studio routes/u);
	}
	const [deepRelative] = await importFindings(
		'import { G } from "../../../../lib/g";\nexport const value = G;\n',
		"components/projects/rovo-core/lib/lint-contract-fixture.ts",
	);
	assert.match(deepRelative.message, /Use the @\/ alias/u, "the shared deep-relative rule still applies inside rovo-core");
});

test("shared UI primitives cannot import app routes or project surfaces", async () => {
	const findings = await importFindings(
		'import { A } from "@/app/contexts/a";\nimport { B } from "@/components/projects/jira/b";\nexport const all = [A, B];\n',
		"components/ui/lint-contract-fixture.tsx",
	);
	assert.equal(findings.length, 2);
	assert.match(findings[0].message, /Shared UI primitives must stay generic/u);
});

test("layers import downward: ui-custom < blocks < projects, with shared layers allowed", async () => {
	const blockFindings = await importFindings(
		[
			'import { A } from "@/components/projects/jira/a";',
			'import { B } from "@/components/projects/shared/b";',
			'import { C } from "@/components/projects/rovo-core/c";',
			'import { D } from "@/components/blocks/jira-work-item/experimental-v3/d";',
			"export const all = [A, B, C, D];",
		].join("\n"),
		"components/blocks/jira-kanban/lint-contract-fixture.tsx",
	);
	assert.deepEqual(blockFindings.map(({ line }) => line), [1, 4]);
	assert.match(blockFindings[0].message, /Blocks sit below projects/u);
	assert.match(blockFindings[1].message, /project-owned snapshots/u);

	const variantOwnerFindings = await importFindings(
		'import { D } from "@/components/blocks/jira-work-item/experimental-v3/d";\nexport const value = D;\n',
		"components/blocks/jira-work-item/experimental-v4/lint-contract-fixture.tsx",
	);
	assert.deepEqual(variantOwnerFindings, []);

	const [uiCustom] = await importFindings(
		'import { A } from "@/components/blocks/agent/a";\nexport const value = A;\n',
		"components/ui-custom/lint-contract-fixture.tsx",
	);
	assert.match(uiCustom.message, /ui-custom sits below blocks and projects/u);
});

test("deep relative imports need the @/ alias outside node:test suites", async () => {
	const source = 'import { A } from "../../lib/a";\nimport { B } from "../b";\nexport const all = [A, B];\n';
	const [finding, ...rest] = await importFindings(source, "components/blocks/demo/lint-contract-fixture.tsx");
	assert.equal(rest.length, 0);
	assert.match(finding.message, /Use the @\/ alias/u);
	assert.deepEqual(await importFindings(source, "components/blocks/demo/lint-contract-fixture.test.ts"), []);
});

test("React 19 APIs replace forwardRef and Context.Provider without flagging library providers", async () => {
	const findings = await syntaxFindings(`
import { createContext, forwardRef } from "react";
import { Tooltip } from "@base-ui/react/tooltip";
const ThemeContext = createContext("light");
export const Input = forwardRef<HTMLInputElement>(function Input(props, ref) { return <input ref={ref} {...props} />; });
export const Theme = () => <ThemeContext.Provider value="dark"><Tooltip.Provider><span /></Tooltip.Provider></ThemeContext.Provider>;
export const Modern = () => <ThemeContext value="dark"><span /></ThemeContext>;
`);
	assert.deepEqual(findings.map(({ line }) => line), [2, 6]);
	assert.match(findings[0].message, /forwardRef/u);
	assert.match(findings[1].message, /<Context value=/u);
});

test("rendered children use a ternary, while boolean props keep `&&`", async () => {
	const findings = await syntaxFindings(`
export const Count = ({ count }: { count: number }) => <div>{count && <span>{count}</span>}</div>;
export const InFragment = ({ ok }: { ok: boolean }) => <>{ok && <span />}</>;
export const Safe = ({ count }: { count: number }) => <div>{count > 0 ? <span>{count}</span> : null}</div>;
export const Props = ({ a, b }: { a: boolean; b: boolean }) => <div aria-selected={a && b} data-active={a && !b} />;
`);
	// Rewriting prop values to `a ? b : null` would drop attributes that render "false".
	assert.deepEqual(findings.map(({ line }) => line), [2, 3]);
	assert.ok(findings.every(({ message }) => /ternary/u.test(message)));
});

test("motion comes from tokens: no inline curves, cubic-bezier strings, or numeric durations", async () => {
	const findings = await syntaxFindings(`
import { motionDuration, motionEase, motionRecipe } from "@/lib/motion";
export const inline = { duration: 0.15, ease: [0.4, 1, 0.6, 1] };
const SOFT_EASE = [0.2, 0, 0, 1];
export const style = { transition: "left 150ms cubic-bezier(0.4, 0, 0, 1)", curve: SOFT_EASE };
export const className = "transition-opacity duration-200";
export const tokens = { duration: motionDuration.normal, ease: motionEase.outPractical, exit: motionRecipe.popup.exit };
export const tokenClasses = "transition-opacity duration-normal ease-out-practical motion-reduce:duration-0";
`);
	assert.deepEqual(findings.map(({ line }) => line), [3, 4, 5, 6]);
	assert.match(findings[0].message, /@\/lib\/motion/u);
	assert.match(findings[2].message, /cubic-bezier/u);
	assert.match(findings[3].message, /duration token utility/u);
});

test("token-priority common mistakes are lint errors under their own rule ids", async () => {
	const tokenRules = ["vpk-tokens/no-raw-white-black", "vpk-tokens/no-tailwind-heading-type", "vpk-tokens/no-arbitrary-tile-radius"];
	const source = `
import { cn } from "@/lib/utils";
export const surface = <div className="rounded-lg bg-white p-4" />;
export const scrim = <div className={cn("absolute inset-0", "dark:bg-black")} />;
export const heading = <h2 className="text-2xl font-semibold text-text">Title</h2>;
export const tile = <span className={\`size-8 rounded-[25%] \${"bg-blue-400"}\`} />;
export const glass = <div className="bg-white/10 bg-surface bg-bg-neutral-bold text-white" />;
export const body = <p className="text-sm font-semibold text-text-subtle">Label</p>;
export const tileToken = <span className="rounded-tile text-2xl" />;
`;
	const findings = await ruleFindings(source, "components/projects/demo/lint-contract-fixture.tsx", tokenRules);
	assert.deepEqual(
		findings.map(({ line, ruleId, severity }) => [line, ruleId, severity]),
		[
			[3, "vpk-tokens/no-raw-white-black", 2],
			[4, "vpk-tokens/no-raw-white-black", 2],
			[5, "vpk-tokens/no-tailwind-heading-type", 2],
			[6, "vpk-tokens/no-arbitrary-tile-radius", 2],
		],
	);
	assert.match(findings[0].message, /bg-surface or bg-bg-neutral-bold/u);
	assert.match(findings[2].message, /font\.heading/u);
	assert.match(findings[3].message, /rounded-tile/u);
	// Same scope as the other app rules: app, components, hooks and lib, not their node:test suites.
	for (const filePath of ["app/demo/lint-contract-fixture.tsx", "hooks/lint-contract-fixture.ts", "lib/lint-contract-fixture.tsx"]) {
		assert.equal((await ruleFindings('export const c = "bg-black";\n', filePath, tokenRules)).length, 1, filePath);
	}
	assert.deepEqual(await ruleFindings('export const c = "bg-black";\n', "components/demo/x.test.ts", tokenRules), []);
});

test("underline color classes other than decoration-current are lint errors", async () => {
	const rule = ["vpk-tokens/no-mismatched-underline-color"];
	const source = `
import { cn } from "@/lib/utils";
export const blue = <a className="text-text hover:underline decoration-link" />;
export const subtle = <a className={cn("no-underline", "hover:decoration-text-subtlest")} />;
export const arbitrary = <a className={\`underline \${"decoration-[#0c66e4]"}\`} />;
export const current = <a className="underline decoration-current decoration-dotted decoration-2" />;
export const shape = <a className="underline decoration-wavy decoration-from-font decoration-clone decoration-[length:3px]" />;
export const name = "rich-text-decoration-mark";
`;
	const findings = await ruleFindings(source, "components/projects/demo/lint-contract-fixture.tsx", rule);
	assert.deepEqual(
		findings.map(({ line, ruleId, severity }) => [line, ruleId, severity]),
		[
			[3, "vpk-tokens/no-mismatched-underline-color", 2],
			[4, "vpk-tokens/no-mismatched-underline-color", 2],
			[5, "vpk-tokens/no-mismatched-underline-color", 2],
		],
	);
	assert.match(findings[0].message, /decoration-current/u);
	assert.deepEqual(await ruleFindings('export const c = "decoration-link";\n', "components/demo/x.test.ts", rule), []);
});

test("off-grid 10px and 14px spacing classes are lint errors", async () => {
	const rule = ["vpk-tokens/no-off-grid-spacing"];
	const source = `
import { cn } from "@/lib/utils";
export const row = <div className="flex gap-2.5 px-3 py-2.5" />;
export const responsive = <div className={cn("p-2", "sm:px-3.5")} />;
export const arbitrary = <div className={\`flex \${"mt-[10px]"}\`} />;
export const negative = <div className="-mx-2.5" />;
export const ok = <div className="gap-0.5 p-1.5 px-3 py-3 gap-2 m-6 size-2.5 w-3.5 h-2.5 top-2.5" />;
`;
	const findings = await ruleFindings(source, "components/projects/demo/lint-contract-fixture.tsx", rule);
	assert.deepEqual(findings.map(({ line, severity }) => [line, severity]), [[3, 2], [4, 2], [5, 2], [6, 2]]);
	assert.match(findings[0].message, /4px or 6px/u);
	assert.deepEqual(await ruleFindings('export const c = "py-2.5";\n', "components/demo/x.test.ts", rule), []);
});

test("shadow-overlay is rejected as a class because no such utility exists", async () => {
	const rule = ["vpk-tokens/no-undefined-overlay-shadow"];
	const source = `
import { cn } from "@/lib/utils";
export const card = <div className="rounded-lg bg-surface-overlay p-3 shadow-overlay" />;
export const toggle = (selected: boolean) => cn("p-0", selected ? "shadow-none" : "shadow-overlay");
export const skip = <a className="sr-only focus:shadow-overlay" href="#main" />;
export const ok = <div className="shadow-2xl" style={{ boxShadow: "var(--ds-shadow-overlay)" }} />;
export const catalog = { "shadow-overlay": 1 };
declare function visualComponent(id: string, name: string): void;
visualComponent("shadow-overlay", "Shadow Overlay");
`;
	const findings = await ruleFindings(source, "components/projects/demo/lint-contract-fixture.tsx", rule);
	assert.deepEqual(findings.map(({ line, severity }) => [line, severity]), [[3, 2], [4, 2], [5, 2]]);
	assert.match(findings[0].message, /shadow-2xl/u);
});

test("date formatting names a locale so SSR and hydration agree", async () => {
	const findings = await syntaxFindings(`
export const risky = new Intl.DateTimeFormat().format(0) + new Date(0).toLocaleDateString();
export const safe = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(0) + new Date(0).toLocaleDateString("en-US");
`);
	assert.equal(findings.length, 2);
	assert.ok(findings.every(({ line, message }) => line === 2 && /explicit locale/u.test(message)));
});

test("prototype placeholder controls are allowed and toasters need an id", async () => {
	const findings = await syntaxFindings(`
import { Toaster } from "@/components/ui/sonner";
declare function save(): void;
export const Controls = () => (
	<>
		<button onClick={() => {}}>No-op</button>
		<button onClick={() => save()}>Save</button>
		<button disabled>Unavailable</button>
		<Toaster />
		<Toaster id="demo" />
	</>
);
`);
	assert.deepEqual(findings.map(({ line }) => line), [9]);
	assert.match(findings[0].message, /unique id/u);
});

test("app/api routes parse JSON through readJsonBody", async () => {
	const findings = await ruleFindings(
		"export async function POST(request: Request) {\n\tconst body = await request.json();\n\treturn Response.json(body);\n}\n",
		"app/api/lint-contract-fixture/route.ts",
		["no-restricted-syntax"],
	);
	assert.equal(findings.length, 1);
	assert.match(findings[0].message, /readJsonBody\(\)/u);
});

test("overlay surfaces reject an added outer border or ring but allow removals and child separators", async () => {
	const findings = await ruleFindings(`
import { HoverCardContent } from "@/components/ui/hover-card";
import { PopoverContent } from "@/components/ui/popover";
import { SheetContent } from "@/components/ui/sheet";
export const Overlays = () => (
	<>
		<PopoverContent className="w-80 border border-border" />
		<HoverCardContent className="ring-1 ring-border" />
		<HoverCardContent className="border-0 p-0 [&_[data-slot=surface]]:border-0" />
		<PopoverContent className="w-80"><div className="border-b border-border" /></PopoverContent>
		<SheetContent className="border-l border-border" />
		<SheetContent className="w-80 shadow-2xl"><div className="border-b border-border" /></SheetContent>
	</>
);
`, "components/blocks/demo/lint-contract-fixture.tsx", ["shadcn/no-restyle"]);
	assert.deepEqual([...new Set(findings.map(({ line }) => line))], [7, 8, 11]);
	assert.ok(findings.every(({ severity }) => severity === 2), "repo-wide overlay contract is an error");
	assert.match(findings[0].message, /overlay elevation/u);
});

test("theme-token rules reject undeclared colors, ungeneratable classes, arbitrary colors and dynamic classes", async () => {
	const rules = ["shadcn/no-raw-colors", "shadcn/no-unknown-classes", "shadcn/no-arbitrary-values", "shadcn/require-static-classes"];
	const findings = await ruleFindings(`
import { Button } from "@/components/ui/button";
export const Tokens = ({ tone }: { tone: string }) => (
	<>
		<div className="text-danger shadow-raised" />
		<svg><path fill="#ff0000" className="bg-pink-500" /></svg>
		<div className="overscroll-behavior-contain" />
		<div className="bg-[#ff0000] text-[var(--ds-text)]" />
		<Button className={\`bg-\${tone}\`} />
		<div className="text-text-danger bg-surface-hovered shadow-md w-[360px] z-[502] text-[11px]" />
		<div className="rich-text-command-menu tiptap-editor agent-instructions-tiptap-editor" />
		<div className="butter-activity-rows butter-pinned-thread-rail butter-session-thread-rail butter-summary-transition butter-thread-disclosure butter-thread-rail" />
		<div className="butter-thread-rails" />
	</>
);
`, "components/blocks/demo/lint-contract-fixture.tsx", rules);
	const byRule = (ruleId) => [...new Set(findings.filter((finding) => finding.ruleId === ruleId).map(({ line }) => line))];
	assert.deepEqual(byRule("shadcn/no-raw-colors"), [5, 6]);
	// Line 12 holds the hook classes of the Project Butter thread-rail stylesheet, allowed by exact
	// name; line 13 is a near miss, so the allowance is not a butter-* wildcard.
	assert.deepEqual(byRule("shadcn/no-unknown-classes"), [7, 13]);
	assert.deepEqual(byRule("shadcn/no-arbitrary-values"), [8]);
	assert.deepEqual(byRule("shadcn/require-static-classes"), [9]);
	assert.ok(findings.every(({ severity }) => severity === 2), "theme-token rules are errors");
});

test("DESIGN.md geometry and type checks reject arbitrary radius, fractional borders, viewport type and caps", async () => {
	const rules = ["vpk-tokens/no-arbitrary-radius", "vpk-tokens/no-fractional-border", "vpk-tokens/no-viewport-type", "vpk-tokens/no-uppercase-tracking"];
	const source = `
export const Geometry = () => (
	<>
		<div className="rounded-[10px] rounded-t-[6px]" />
		<div className="border-[1.5px]" />
		<p className="text-[4vw] md:text-[clamp(1rem,2vw,2rem)]" />
		<p className="uppercase tracking-widest" />
		<p className="tracking-[0.1em]" />
		<div className="rounded-lg rounded-tile rounded-[inherit] border border-2 text-[11px] tracking-tight normal-case" />
	</>
);
`;
	const findings = await ruleFindings(source, "components/blocks/demo/lint-contract-fixture.tsx", rules);
	const byRule = (ruleId) => [...new Set(findings.filter((finding) => finding.ruleId === ruleId).map(({ line }) => line))];
	assert.deepEqual(byRule("vpk-tokens/no-arbitrary-radius"), [4]);
	assert.deepEqual(byRule("vpk-tokens/no-fractional-border"), [5]);
	assert.deepEqual(byRule("vpk-tokens/no-viewport-type"), [6]);
	assert.deepEqual(byRule("vpk-tokens/no-uppercase-tracking"), [7, 8]);
	assert.deepEqual(byRule("vpk-tokens/no-arbitrary-radius").length, 1, "rounded-[inherit] and scale steps pass");
	assert.deepEqual(
		(await ruleFindings("export const ROW = \"uppercase rounded-[10px]\";\n", "components/blocks/demo/classes.ts", rules)).map(({ ruleId }) => ruleId).sort(),
		["vpk-tokens/no-arbitrary-radius", "vpk-tokens/no-uppercase-tracking"],
		"class constants in .ts files are checked",
	);
	assert.deepEqual(await ruleFindings(source, "components/projects/jira-team-eu26-end/finale/lint-contract-fixture.tsx", rules), [], "motion-led stages opt out");
	assert.deepEqual(await ruleFindings(source, "components/arts/demo/lint-contract-fixture.tsx", rules), [], "art surfaces opt out");
});

test("overlay surfaces use shadow-2xl and menu sections use DropdownMenuSeparator", async () => {
	const findings = await ruleFindings(`
import { PopoverContent } from "@/components/ui/popover";
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
export const Menus = () => (
	<>
		<PopoverContent className="w-80 shadow-xl" />
		<DropdownMenuContent className="shadow-2xl">
			<DropdownMenuLabel className="border-b border-border" />
			<DropdownMenuItem className="border-t" />
			<DropdownMenuItem className="md:border-b-2 border-t-[1px]" />
			<DropdownMenuSeparator />
			<DropdownMenuItem className="gap-2" />
		</DropdownMenuContent>
	</>
);
`, "components/blocks/demo/lint-contract-fixture.tsx", ["shadcn/no-restyle"]);
	assert.deepEqual([...new Set(findings.map(({ line }) => line))], [6, 8, 9, 10]);
	assert.ok(findings.every(({ severity }) => severity === 2));
	assert.match(findings[0].message, /shadow-2xl/u);
	assert.match(findings.at(-1).message, /DropdownMenuSeparator/u);
	const pilotOverride = await ruleFindings(`
import { TooltipContent } from "@/components/ui/tooltip";
export const Tip = () => <TooltipContent className="shadow-xl" />;
`, "components/blocks/agent-session-column/agent-session-column-header.tsx", ["shadcn/no-restyle"]);
	assert.equal(pilotOverride.length, 1, "per-file pilot overrides keep the repo-wide overlay contract");
});

test("raw Base UI popovers use menu radius without a second perimeter", async () => {
	const findings = await ruleFindings(`
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
export const Popup = () => <PopoverPrimitive.Popup className="rounded-xl border shadow-xl" />;
export const Valid = () => <PopoverPrimitive.Popup className="rounded-lg border-0 shadow-2xl" />;
export const WrongRadius = () => <PopoverPrimitive.Popup className="rounded-xl" />;
export const WrongBorder = () => <PopoverPrimitive.Popup className="border" />;
export const WrongShadow = () => <PopoverPrimitive.Popup className="shadow-xl" />;
export const Focus = () => <PopoverPrimitive.Popup className="rounded-lg shadow-2xl focus-visible:ring-2" />;
export const Arbitrary = () => <PopoverPrimitive.Popup className="border-[1px] ring-[1px]" />;
export const DefaultRadius = () => <PopoverPrimitive.Popup className="rounded" />;
export const ExtraShadow = () => <PopoverPrimitive.Popup className="shadow-[0_0_0_1px_red]" />;
`, "components/blocks/demo/lint-contract-fixture.tsx", ["shadcn/no-restyle", "vpk-tokens/no-popover-perimeter"]);
	assert.deepEqual([...new Set(findings.map((finding) => finding.line))], [3, 5, 6, 7, 9, 10, 11]);
	assert.equal(findings.every((finding) => finding.severity === 2), true);
	assert.match(findings[0].message, /rounded-lg|overlay/u);
});

test("primitives may compose dynamic classes and art scenes may pass literal colors", async () => {
	const rules = ["shadcn/no-raw-colors", "shadcn/require-static-classes", "shadcn/no-arbitrary-values"];
	const primitive = await ruleFindings(`
import { Slot } from "@/components/ui/slot";
export const Box = ({ size }: { size: string }) => <Slot className={\`h-\${size} w-[13px]\`} />;
`, "components/ui/lint-contract-fixture.tsx", rules);
	assert.deepEqual(primitive, []);
	const art = await ruleFindings(`
export const Scene = () => <mesh><meshBasicMaterial color="#8ec8ff" /></mesh>;
`, "components/arts/demo/lint-contract-fixture.tsx", rules);
	assert.deepEqual(art, []);
});

test("clickable UI is focusable and keyboard-operable, and hidden UI is unreachable", async () => {
	const findings = await ruleFindings(`
declare function open(): void;
export const Controls = () => (
	<>
		<div onClick={() => open()}>Open</div>
		<button type="button" aria-hidden="true">Hidden but focusable</button>
		<button type="button" onClick={() => open()}>Open</button>
		<div role="button" tabIndex={0} onClick={() => open()} onKeyDown={() => open()}>Open</div>
		<span aria-hidden="true">decorative</span>
	</>
);
`, "components/blocks/demo/lint-contract-fixture.tsx", [
		"jsx-a11y/click-events-have-key-events",
		"jsx-a11y/no-aria-hidden-on-focusable",
		"jsx-a11y/no-static-element-interactions",
	]);
	assert.deepEqual(findings.map(({ line, ruleId }) => [line, ruleId]).sort(), [
		[5, "jsx-a11y/click-events-have-key-events"],
		[5, "jsx-a11y/no-static-element-interactions"],
		[6, "jsx-a11y/no-aria-hidden-on-focusable"],
	]);
	assert.ok(findings.every(({ severity }) => severity === 2));
});

test("only activation handlers make an element a control; hover, focus and drag handlers track state", async () => {
	const findings = await ruleFindings(`
declare function open(): void;
declare function track(): void;
declare const isOpen: boolean;
export const Surfaces = () => (
	<>
		<div onMouseDown={() => open()}>Press</div>
		<section aria-label="Board" onClick={() => open()}>Board</section>
		<div onMouseEnter={() => track()} onFocus={() => track()} onBlur={() => track()}>Reveal</div>
		<div onDragOver={() => track()} onDrop={() => track()}>Drop</div>
		<div role={isOpen ? "button" : undefined} tabIndex={0} onClick={() => open()} onKeyDown={() => open()}>Card</div>
		<iframe title="Preview" onLoad={() => track()} />
		<canvas role="img" aria-label="Orb" />
		<ul role="listbox"><li role="option" aria-selected="false">One</li></ul>
	</>
);
`, "components/blocks/demo/lint-contract-fixture.tsx", [
		"jsx-a11y/no-interactive-element-to-noninteractive-role",
		"jsx-a11y/no-noninteractive-element-interactions",
		"jsx-a11y/no-noninteractive-element-to-interactive-role",
		"jsx-a11y/no-static-element-interactions",
	]);
	assert.deepEqual(findings.map(({ line, ruleId }) => [line, ruleId]).sort(), [
		[7, "jsx-a11y/no-static-element-interactions"],
		[8, "jsx-a11y/no-noninteractive-element-interactions"],
	]);
	assert.ok(findings.every(({ severity }) => severity === 2));
});

// eslint.config.mjs copies these four rules' options from eslint-plugin-jsx-a11y's own
// recommended config (PR 2255): the plugin arrives through eslint-config-next, so it cannot be
// imported directly. Read the recommended config from the plugin object ESLint resolved, so a
// plugin upgrade that changes those options fails here instead of drifting silently.
test("narrowed jsx-a11y rules keep the installed plugin's recommended options", async () => {
	const config = await eslint.calculateConfigForFile("components/blocks/demo/lint-contract-fixture.tsx");
	const recommended = config.plugins["jsx-a11y"].configs.recommended.rules;
	for (const rule of [
		"jsx-a11y/no-interactive-element-to-noninteractive-role",
		"jsx-a11y/no-noninteractive-element-interactions",
		"jsx-a11y/no-noninteractive-element-to-interactive-role",
		"jsx-a11y/no-static-element-interactions",
	]) {
		const [, ...recommendedOptions] = recommended[rule];
		const [severity, ...configuredOptions] = config.rules[rule];
		assert.equal(severity, 2, rule);
		assert.ok(recommendedOptions.length > 0, `${rule}: the plugin no longer recommends options; revisit eslint.config.mjs`);
		assert.deepEqual(configuredOptions, recommendedOptions, `${rule}: eslint.config.mjs no longer matches eslint-plugin-jsx-a11y's recommended options`);
	}
});

test("component tests prove behavior instead of adding source-text regex assertions", async () => {
	const findings = await ruleFindings(`
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const PAGE_SOURCE = readFileSync("components/blocks/demo/page.tsx", "utf8");
assert.match(PAGE_SOURCE, /onSave=\\{handleSave\\}/u);
assert.doesNotMatch(readFileSync("components/blocks/demo/page.tsx", "utf8"), /forwardRef/u);
async function behavior(view) {
	assert.match(view.tabOrder().join(","), /Save/u);
	assert.equal(view.isFocused(view.getByRole("button", { name: "Save" })), true);
}
module.exports = { behavior };
`, "components/blocks/demo/lint-contract-fixture.test.js", ["no-restricted-syntax"]);
	assert.deepEqual(findings.map(({ line }) => line), [5, 6]);
	assert.match(findings[0].message, /renderComponent\(\)/u);
});

test("browser specs resolve the app origin instead of hardcoding a port or host", async () => {
	const findings = await ruleFindings(`
import { appUrl } from "../helpers/origin";
const LEGACY = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const OTHER = \`https://26b9.localhost/jira-team-eu26\`;
export const target = appUrl("/jira-team-eu26");
export const all = [LEGACY, OTHER];
`, "tests/projects/lint-contract-fixture.spec.ts", ["no-restricted-syntax"]);
	assert.deepEqual(findings.map(({ line }) => line), [3, 4]);
	assert.match(findings[0].message, /tests\/helpers\/origin\.ts/u);
});

test("React compiler rules and the underscore convention are errors", async () => {
	const findings = await ruleFindings(`
import { useRef } from "react";
export function Latest({ value, _legacy }: { value: number; _legacy?: string }) {
	const latest = useRef(value);
	latest.current = value;
	const unused = 1;
	return <span>{value}</span>;
}
`, "components/projects/demo/lint-contract-fixture.tsx", ["react-hooks/refs", "@typescript-eslint/no-unused-vars"]);
	assert.deepEqual(findings.map(({ line, ruleId, severity }) => [line, ruleId, severity]), [
		[5, "react-hooks/refs", 2],
		[6, "@typescript-eslint/no-unused-vars", 2],
	]);
});

test("Button padding violations explain the real sizes and shared owner", async () => {
	const findings = await designSystemFindings(`
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="px-2">Save</Button>;
`);
	assert.equal(findings.length, 1);
	assert.equal(findings[0].ruleId, "shadcn/no-restyle");
	assert.equal(findings[0].severity, 1);
	assert.match(findings[0].message, /compact/u);
	assert.match(findings[0].message, /components\/ui\/button\.tsx/u);
	assert.match(findings[0].message, /DESIGN\.md/u);
});

test("Button owns appearance and height even through variants and aliases", async () => {
	const findings = await designSystemFindings(`
import { Button as SaveButton } from "@/components/ui/button";
export const Fixture = () => <SaveButton className="hover:rounded-full md:h-12 bg-bg-danger" />;
`);
	assert.equal(findings.length, 3);
	assert.ok(findings.every((finding) => finding.ruleId === "shadcn/no-restyle"));
});

test("the copied Team EU26 End project retains the Button contract", async () => {
	const invalid = `import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="px-2 h-12" />;`;
	const valid = `import { Button } from "@/components/ui/button";
export const Fixture = () => <Button size="compact" className="w-full" />;`;
	const filePath = "components/projects/jira-team-eu26-end/lint-contract-fixture.tsx";
	assert.equal((await designSystemFindings(invalid, filePath)).length, 2);
	assert.deepEqual(await designSystemFindings(valid, filePath), []);
});

test("the normal column consumers receive the same Button contract", async () => {
	const findings = await designSystemFindings(`
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="px-2 h-12" />;
`, "components/blocks/agent-session-column/agent-session-column-header.tsx");
	assert.equal(findings.length, 2);
});

test("forwarding wrappers preserve Button ownership and accept received className", async () => {
	// Wrapper resolution needs a real file. Use the actual pilot config with
	// disposable source under output/, without writing into component owners.
	mkdirSync("output", { recursive: true });
	const directory = mkdtempSync(path.join(process.cwd(), "output/lint-contract-"));
	try {
		const filePath = path.join(directory, "wrapper.tsx");
		const source = `
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
function SaveButton({ className }: { className?: string }) {
	return <Button className={cn("w-full", className)} />;
}
export const Fixture = () => <SaveButton className="px-2" />;
`;
		writeFileSync(filePath, source);
		const { languageOptions, plugins, rules, settings, linterOptions } = await eslint.calculateConfigForFile(PILOT_FILE);
		const linter = new ESLint({
			overrideConfigFile: true,
			overrideConfig: [{ files: ["**/*.tsx"], languageOptions, plugins, rules, settings, linterOptions }],
		});
		const findings = await designSystemFindings(source, filePath, linter);
		assert.equal(findings.length, 1);
		assert.match(findings[0].message, /Button/u);
		assert.match(findings[0].message, /SaveButton/u);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
});

test("Button variants, shape and supported conditional layout remain valid", async () => {
	assert.deepEqual(await designSystemFindings(`
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
export const Fixture = ({ wide }: { wide: boolean }) => (
	<Button size="compact" shape="circle" variant="ghost" className={cn("mt-2 shrink-0", wide ? "w-full" : "w-auto")} />
);
`), []);
});

test("Badge appearance violations suggest its real variants", async () => {
	const findings = await designSystemFindings(`
import { Badge } from "@/components/ui/badge";
export const Fixture = () => <Badge className="bg-bg-danger">3</Badge>;
`);
	assert.equal(findings.length, 1);
	assert.match(findings[0].message, /informationBold/u);
	assert.match(findings[0].message, /components\/ui\/badge\.tsx/u);
});

test("Badge owns padding and height while its variants and layout pass", async () => {
	assert.equal((await designSystemFindings(`
import { Badge } from "@/components/ui/badge";
export const Fixture = () => <Badge className="px-2 h-8" />;
`)).length, 2);
	assert.deepEqual(await designSystemFindings(`
import { Badge } from "@/components/ui/badge";
export const Fixture = () => <Badge variant="informationBold" className="ml-2 shrink-0" max={99}>3</Badge>;
`), []);
});

test("pilot leaves container composition and plain elements flexible", async () => {
	assert.deepEqual(await designSystemFindings(`
import { CardContent } from "@/components/ui/card";
export const Fixture = () => <CardContent className="p-6 text-sm"><div className="bg-blue-400" /></CardContent>;
`), []);
});

test("primitive implementations and consumers outside the pilot are not restricted", async () => {
	const source = `
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="px-2 bg-bg-danger" />;
`;
	assert.deepEqual(await designSystemFindings(source, "components/ui/lint-contract-fixture.tsx"), []);
	assert.deepEqual(await designSystemFindings(source, "components/projects/jira/lint-contract-fixture.tsx"), []);
});

test("column lifecycle exceptions preserve reveal and drag chips without allowing restyling elsewhere", async () => {
	const source = `
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="opacity-0 hover:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 transition-opacity duration-normal ease-out-practical motion-reduce:transition-none border border-border bg-surface-overlay! text-icon-subtle" />;
`;
	assert.deepEqual(await designSystemFindings(source, "components/blocks/agent-session-column/index.tsx"), []);
	assert.ok((await designSystemFindings(source)).length > 0);
	assert.equal((await designSystemFindings(`
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="px-2 bg-bg-danger h-12" />;
`, "components/blocks/agent-session-column/index.tsx")).length, 3);
});

test("collapsed Expand keeps the gutter hit area transparent with focus paint on its visual child", async () => {
	const headerFile = "components/blocks/agent-session-column/agent-session-column-header.tsx";
	const source = `
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button size="icon-compact" className="bg-transparent hover:bg-transparent active:bg-transparent aria-pressed:bg-transparent aria-expanded:bg-transparent focus-visible:border-transparent focus-visible:ring-0" />;
`;
	assert.deepEqual(await designSystemFindings(source, headerFile), []);
	assert.equal((await designSystemFindings(source)).length, 7);
	assert.equal((await designSystemFindings(`
import { Button } from "@/components/ui/button";
export const Fixture = () => <Button className="px-2 bg-bg-danger h-12" />;
`, headerFile)).length, 3);
});

test("the CI pilot command rejects warnings and accepts valid component usage", () => {
	const lintCommand = require("../package.json").scripts["lint:design-system"];
	assert.ok(lintCommand, "the design-system CI command must exist");
	const [command, ...args] = lintCommand.split(/\s+/u);
	assert.equal(command, "eslint");
	assert.ok(args.includes("components/projects/jira-team-eu26"));
	assert.ok(args.includes("components/projects/jira-team-eu26-end"));
	assert.ok(args.includes("components/blocks/agent-session-column"));
	const eslintBin = path.join(path.dirname(require.resolve("eslint/package.json")), "bin/eslint.js");
	const run = (classes) => spawnSync(process.execPath, [
		eslintBin, ...args, "--stdin", "--stdin-filename", PILOT_FILE,
	], {
		input: `import { Button } from "@/components/ui/button";
export const Fixture = () => <Button size="compact" className="${classes}" />;`,
		encoding: "utf8",
	});
	const invalid = run("px-2");
	assert.equal(invalid.status, 1, invalid.stderr);
	assert.match(invalid.stdout, /shadcn\/no-restyle/u);
	const valid = run("w-full");
	assert.equal(valid.status, 0, valid.stderr);
});

test("the full lint command applies the pilot to the same paths with the same zero-warning budget", () => {
	// ci:pr and CI run only `pnpm run lint`; lint:design-system stays as a fast scoped run.
	const { scripts } = require("../package.json");
	const [pilotCommand, ...pilotArgs] = scripts["lint:design-system"].split(/\s+/u);
	const [lintCommand, ...lintArgs] = scripts.lint.split(/\s+/u);
	assert.equal(pilotCommand, "eslint");
	assert.equal(lintCommand, "eslint");
	const options = (args) => args.filter((arg, index) => arg.startsWith("-") || /^\d+$/u.test(arg) && args[index - 1]?.startsWith("-"));
	const targets = (args) => args.filter((arg) => !options(args).includes(arg));
	assert.deepEqual(options(lintArgs), options(pilotArgs), "both commands use the same flags (--max-warnings 0)");
	for (const pilotPath of targets(pilotArgs)) {
		assert.ok(targets(lintArgs).some((target) => pilotPath === target || pilotPath.startsWith(`${target}/`)), `lint covers ${pilotPath}`);
	}
	assert.doesNotMatch(scripts["ci:pr"], /lint:design-system/u);
	const eslintBin = path.join(path.dirname(require.resolve("eslint/package.json")), "bin/eslint.js");
	const run = (classes) => spawnSync(process.execPath, [
		eslintBin, ...options(lintArgs), "--stdin", "--stdin-filename", PILOT_FILE,
	], {
		input: `import { Button } from "@/components/ui/button";
export const Fixture = () => <Button size="compact" className="${classes}" />;`,
		encoding: "utf8",
	});
	const invalid = run("px-2");
	assert.equal(invalid.status, 1, invalid.stderr);
	assert.match(invalid.stdout, /shadcn\/no-restyle/u);
	assert.equal(run("w-full").status, 0);
});

test("the aligned class merger preserves semantic tokens and conditional class precedence", async () => {
	const { cn } = await import("cn");
	assert.equal(cn("h-8 px-3 bg-primary", "h-6 px-2 bg-bg-selected"), "h-6 px-2 bg-bg-selected");
	assert.equal(cn("text-sm text-text-subtle", "text-text-danger"), "text-sm text-text-danger");
	assert.equal(cn("duration-normal ease-out-practical", false, { "motion-reduce:transition-none": true }), "duration-normal ease-out-practical motion-reduce:transition-none");
});

test("feature code cannot render a second main landmark; only MainLandmark owns it", async () => {
	const ruleIds = ["vpk-landmarks/no-nested-main"];
	const source = [
		"export function Demo() {",
		"\treturn (",
		"\t\t<>",
		"\t\t\t<main className=\"h-screen\" />",
		"\t\t\t<div role=\"main\" />",
		"\t\t\t<div role={\"main\"} />",
		"\t\t\t<div role={`main`} />",
		"\t\t\t<motion.main />",
		"\t\t\t<section aria-label=\"Settings\" />",
		"\t\t\t<div role={\"region\"} />",
		"\t\t\t<div />",
		"\t\t</>",
		"\t);",
		"}",
	].join("\n");
	for (const filePath of [
		"components/projects/demo/lint-contract-fixture.tsx",
		"components/ui/lint-contract-fixture.tsx",
		"app/demo/lint-contract-fixture.tsx",
		"lib/demo/lint-contract-fixture.tsx",
		"hooks/lint-contract-fixture.tsx",
	]) {
		const findings = await ruleFindings(source, filePath, ruleIds);
		assert.deepEqual(findings.map(({ line, severity }) => [line, severity]), [[4, 2], [5, 2], [6, 2], [7, 2], [8, 2]], filePath);
		assert.match(findings[0].message, /only main landmark/u);
	}
	assert.deepEqual(await ruleFindings(source, "components/utils/main-landmark.tsx", ruleIds), []);
});

test("rendered tests assert on strings and booleans, never on DOM nodes", async () => {
	const ruleIds = ["vpk-tests/no-dom-node-assert"];
	const mustCatch = [
		'assert.equal(view.queryByText("Saved"), null);',
		'assert.notEqual(view.getByRole("button", { name: "Save" }), null);',
		'assert.strictEqual(view.queryByRole("dialog"), null);',
		'assert.notStrictEqual(document.querySelector("[data-slot=toast]"), null);',
		'assert.deepEqual(view.getAllByRole("tab"), []);',
		'assert.deepStrictEqual(view.container.querySelectorAll("li"), []);',
		'assert.equal(view.getByRole("row").closest("table"), null);',
		'assert.equal(document.getElementById("save"), null);',
		"assert.equal(document.activeElement, saveButton);",
		"assert.equal(saveButton, view.getByRole(\"button\").parentElement);",
		'assert.equal(await view.findByText("Saved"), null);',
		'assert.equal(view.getAllByRole("tab")[0], null);',
		'assert.equal(view.getAllByRole("tab").find((tab) => tab.textContent === "A"), undefined);',
		"assert.equal(saveButton, null);",
		"assert.equal(firstTab, null);",
		'assert.strict.equal(view.queryByText("Saved"), null);',
		'equal(view.queryByText("Saved"), null);',
		'strictEqual(view.queryByText("Saved"), null);',
		"assert.equal(document.body.firstElementChild, null);",
		"assert.notEqual(content(), null);",
	];
	const mustNotReport = [
		'assert.equal(view.queryByText("Saved") === null, true);',
		'assert.ok(view.queryByRole("dialog") !== null);',
		'assert.equal(Boolean(view.queryByText("Saved")), false);',
		'assert.equal(view.getByRole("button").textContent, "Save");',
		'assert.equal(view.getByRole("button").getAttribute("aria-expanded"), "true");',
		'assert.equal(view.getAllByRole("tab").length, 2);',
		'assert.equal(view.container.querySelectorAll("li").length, 3);',
		'assert.deepEqual(view.getAllByRole("tab").map((tab) => tab.textContent), ["A", "B"]);',
		"assert.equal(document.activeElement === saveButton, true);",
		"assert.equal(view.isFocused(saveButton), true);",
		'assert.equal(saveButton?.textContent, "Save");',
		"assert.equal(laterButton, null);",
		'assert.deepEqual(registry.getById("save"), { id: "save" });',
		'assert.equal(response.body, "ok");',
		"assert.equal(element.props.children, \"Save\");",
		'assert.ok(view.getByRole("button"));',
		'assert.match(view.getByRole("button").textContent, /Save/u);',
		"assert.equal(entry.node, h.issues[0].parentElement);",
		"[{ body: null }].forEach((document) => assert.equal(document.body, null));",
		"assert.equal(tree.parentNode, null);",
		'assert.equal(...[view.queryByText("Saved"), null]);',
		'assert.equal(contentText(), "Saved");',
	];
	const prelude = [
		'const assert = require("node:assert/strict");',
		'const { equal, strictEqual } = require("node:assert");',
		"async function check(view, registry, response, element, h, entry) {",
		'\tconst saveButton = view.getByRole("button", { name: "Save" });',
		'\tconst [firstTab] = view.getAllByRole("tab");',
		"\tlet laterButton = null;",
		'\tlaterButton = view.getByRole("button");',
		"\tconst tree = { parentNode: null };",
		'\tconst content = () => view.container.querySelector("[data-slot=content]");',
		'\tconst contentText = () => view.container.querySelector("[data-slot=content]").textContent;',
	];
	const source = [...prelude, ...[...mustCatch, ...mustNotReport].map((line) => `\t${line}`), "}", "module.exports = { check };", ""].join("\n");
	const catchLines = mustCatch.map((_, index) => prelude.length + index + 1);
	for (const filePath of [
		"components/blocks/demo/lint-contract-fixture.behavior.test.js",
		"app/demo/lint-contract-fixture.test.mjs",
		"hooks/lint-contract-fixture.test.ts",
		"lib/demo/lint-contract-fixture.test.js",
		"scripts/lib/render-component.test.js",
	]) {
		const findings = await ruleFindings(source, filePath, ruleIds);
		const reported = findings.map(({ line }) => source.split("\n")[line - 1].trim());
		assert.deepEqual(reported, mustCatch, filePath);
		assert.deepEqual(findings.map(({ line, severity }) => [line, severity]), catchLines.map((line) => [line, 2]), filePath);
		assert.match(findings[0].message, /assert\.equal on a DOM node: when it fails, node:assert prints the whole document/u);
		assert.match(findings[0].message, /assert\.equal\(view\.queryByText\("x"\) === null, true\)/u);
	}
	const esmFindings = await ruleFindings(
		'import { deepEqual as same } from "node:assert/strict";\nexport function check(view) {\n\tsame(view.getAllByRole("tab"), []);\n}\n',
		"components/blocks/demo/lint-contract-fixture.behavior.test.js",
		ruleIds,
	);
	assert.deepEqual(esmFindings.map(({ line }) => line), [3], "a renamed ESM import of an assert method is still caught");
	assert.deepEqual(await ruleFindings(source, "backend/lint-contract-fixture.test.js", ruleIds), [], "suites that cannot render stay out of scope");
});
