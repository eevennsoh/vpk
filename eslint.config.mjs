import { createRequire } from "node:module";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { plugin as shadcn } from "@shadcn/lint";
import { builtinRules } from "eslint/use-at-your-own-risk";
import vpkTests from "./scripts/lib/eslint-plugin-vpk-tests.mjs";

const installedReactVersion = createRequire(import.meta.url)("react/package.json").version;

const buttonRestyleContract = {
	pattern: "^Button$",
	allow: ["layout"],
	deny: ["h-*", "min-h-*", "max-h-*", "size-*"],
	message: {
		layout: "Button owns its height. Use its size prop in {{file}}; keep placement and width at the caller.",
		shape: "Use Button's shape or variant props in {{file}} instead of overriding its radius or border.",
	},
};
const badgeRestyleContract = {
	pattern: "^Badge$",
	allow: ["layout"],
	deny: ["h-*", "min-h-*", "max-h-*", "size-*"],
};
// gotchas-ui.md: overlay elevation already defines the surface, so an outer border or
// ring draws a double outline. Separators on the surface's children stay allowed.
const overlaySurfaceContract = {
	pattern: "^(Popover|DropdownMenu|DropdownMenuSub|HoverCard|ContextMenu|ContextMenuSub|Menubar|MenubarSub|Select|Combobox|NavigationMenu|Tooltip|Sheet)Content$",
	allow: ["*"],
	// Width classes only: border-0 / ring-0 removals stay legal.
	deny: [
		"border", "border-x", "border-y", "border-s", "border-e", "border-t", "border-r", "border-b", "border-l",
		"border-2", "border-4", "border-8", "border-[*", "ring", "ring-1", "ring-2", "ring-4", "ring-8", "ring-[*",
		// DESIGN.md › Shadow vocabulary: shadow-xl adds a second 1px perimeter to the ADS overlay shadow.
		"shadow-xl",
	],
	message: {
		shape: "{{file}} surfaces are defined by overlay elevation; drop the outer border/ring (gotchas-ui.md) and keep separators on children.",
		effects: "Overlay elevation is shadow-2xl; shadow-xl doubles the 1px perimeter (DESIGN.md › Shadow vocabulary).",
	},
};
const rawPopoverSurfaceContract = {
	...overlaySurfaceContract,
	pattern: "^PopoverPopup$",
	deny: ["shadow-xs", "shadow-sm", "shadow-md", "shadow-lg", "shadow-xl", "shadow-inner", "shadow-[*", "rounded-none", "rounded-xs", "rounded-sm", "rounded-md", "rounded-xl", "rounded-2xl", "rounded-3xl", "rounded-full", "rounded-[*", "rounded-t-*", "rounded-r-*", "rounded-b-*", "rounded-l-*", "rounded-tl-*", "rounded-tr-*", "rounded-br-*", "rounded-bl-*"],
	message: {
		...overlaySurfaceContract.message,
		shape: "Popover surfaces use rounded-lg (8px) and overlay elevation without an extra border or ring (DESIGN.md).",
	},
};
// DESIGN.md › Menu and picker separators: DropdownMenuSeparator, not a border on a row.
const menuRowSeparatorContract = {
	pattern: "^DropdownMenu(Item|Label|Group|CheckboxItem|RadioItem|SubTrigger)$",
	allow: ["*"],
	deny: [
		"border-t", "border-b", "border-y",
		"border-t-2", "border-b-2", "border-y-2", "border-t-4", "border-b-4", "border-y-4", "border-t-8", "border-b-8", "border-y-8",
		"border-t-[*", "border-b-[*", "border-y-[*",
	],
	message: {
		shape: "Separate menu sections with DropdownMenuSeparator instead of a row border (DESIGN.md › Menu and picker separators).",
	},
};
const designSystemRestyleOptions = {
	// Other primitives remain flexible until their contracts are reviewed.
	allow: ["*"],
	componentImports: ["^@base-ui/react/popover$"],
	contracts: [buttonRestyleContract, badgeRestyleContract, overlaySurfaceContract, rawPopoverSurfaceContract, menuRowSeparatorContract],
};

const vpkIconRestrictedImportNames = [
	"Activity",
	"AlertCircle",
	"ArrowLeft",
	"ArrowRight",
	"Blocks",
	"Code",
	"Calendar",
	"Check",
	"ChevronDown",
	"ChevronRight",
	"ChevronsUpDown",
	"ExternalLink",
	"FileText",
	"Footprints",
	"Forward",
	"GalleryVerticalEnd",
	"Keyboard",
	"LineChart",
	"Link",
	"Maximize2",
	"Menu",
	"MessageCircleQuestion",
	"Mic",
	"MicOff",
	"MoreHorizontal",
	"MousePointerClick",
	"Pause",
	"Play",
	"RotateCw",
	"Search",
	"Settings",
	"Square",
	"Settings2",
	"Trash2",
	"TreePine",
	"TrendingDown",
	"TrendingUp",
	"VolumeX",
	"Waves",
];

const appComponentRestrictedImportPaths = [
	{
		name: "lucide-react",
		message:
			'Use "@/components/ui/vpk-icons" or direct "@atlaskit/icon" imports instead of "lucide-react".',
	},
	{
		name: "@/components/ui/vpk-icons",
		importNames: vpkIconRestrictedImportNames,
		message:
			'Use the stable "*Icon" exports from "@/components/ui/vpk-icons" instead of the Lucide-compat aliases.',
	},
	{
		// The package entry brings the Tiptap editor runtime; menu-only importers would load it for nothing.
		name: "@/components/ui-custom/rich-text-editor",
		importNames: [
			"RichTextCommandMenuSearchField",
			"RichTextMentionVisualMark",
			"RichTextSuggestionEmptyState",
			"RichTextSuggestionMenu",
			"getMentionChildItems",
			"getSuggestionOverflowFooterItem",
			"useCommandMenuScrollMask",
		],
		message:
			'Import menu pieces from "@/components/ui-custom/rich-text-editor/menus", the Tiptap-free entry, so the route does not load the editor runtime.',
	},
];

// Flat config replaces a rule's options wholesale when a later block matches the
// same file, so every scoped block composes the shared patterns through this helper.
const sharedRestrictedImportPatterns = [
	{
		// Specifiers with an explicit extension stay legal: node:test loads those modules
		// directly with type stripping, which cannot resolve the @/ alias.
		regex: "^(\\.\\./){2,}(?!.*\\.[cm]?[jt]sx?$)",
		message: "Use the @/ alias instead of a deep relative import (AGENTS.md → Non-negotiable Defaults).",
	},
];

function restrictedImports(...scopePatterns) {
	return [
		"error",
		{
			paths: appComponentRestrictedImportPaths,
			patterns: [...sharedRestrictedImportPatterns, ...scopePatterns],
		},
	];
}

const blockLayerImportPattern = {
	// shared and rovo-core are the cross-project layers that blocks may build on.
	group: ["@/components/projects/*", "!@/components/projects/shared", "!@/components/projects/rovo-core"],
	message:
		"Blocks sit below projects. Move the shared behavior into the block (or components/projects/shared) and let the project pass it in.",
};
const frozenVariantImportPattern = {
	group: ["@/components/blocks/jira-work-item/experimental-v*/**"],
	message:
		"Numbered experimental variants are project-owned snapshots. Import the block's stable surface or move the shared piece out of the variant.",
};

// One array per scope because no-restricted-syntax options are also replaced wholesale.
const react19Syntax = [
	{
		selector: "ImportDeclaration[source.value='react'] > ImportSpecifier[imported.name='forwardRef'], MemberExpression[object.name='React'][property.name='forwardRef']",
		message: "React 19 passes ref as a regular prop; don't use forwardRef.",
	},
	{
		selector: "JSXOpeningElement > JSXMemberExpression[object.name=/Context$/][property.name='Provider']",
		message: "React 19: render <Context value={…}> instead of <Context.Provider>.",
	},
];
// Children only: react/jsx-no-leaked-render also flags prop values, where `a && b` → null
// would drop attributes like aria-*/data-* that render `false`.
const conditionalRenderSyntax = [
	{
		selector: ":matches(JSXElement, JSXFragment) > JSXExpressionContainer > LogicalExpression[operator='&&']",
		message: "Render conditionally with a ternary (cond ? <X /> : null); `&&` renders 0 or \"\" when the condition is falsy.",
	},
];
const motionTokenSyntax = [
	{
		selector: "Property[key.name=/^(ease|easing)$/] > ArrayExpression, VariableDeclarator[id.name=/(EASE|[Ee]ase|CURVE|[Cc]urve|BEZIER|[Bb]ezier)$/] > ArrayExpression[elements.length=4]",
		message: "Use a curve from @/lib/motion (motionEase.*) instead of an inline cubic-bezier array.",
	},
	{
		selector: "Literal[value=/cubic-bezier\\(/], TemplateElement[value.raw=/cubic-bezier\\(/]",
		message: "Use var(--ease-*) or an ease-* utility instead of a hand-written cubic-bezier().",
	},
	{
		selector: "Literal[value=/\\bduration-(\\[[0-9]|[1-9])/], TemplateElement[value.raw=/\\bduration-(\\[[0-9]|[1-9])/]",
		message: "Use a duration token utility (duration-fast, duration-normal, duration-medium, …) instead of a numeric duration.",
	},
];
const hydrationSafeSyntax = [
	{
		selector: "NewExpression[callee.object.name='Intl'][arguments.length=0], CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/][arguments.length=0]",
		message: 'Pass an explicit locale (e.g. "en-US") so server and client format identically.',
	},
];
const capabilitySyntax = [
	{
		selector: "JSXOpeningElement[name.name='Toaster']:not(:has(JSXAttribute[name.name='id']))",
		message: "Give each <Toaster /> a unique id and pass the matching toasterId to toast.* (gotchas-ui.md).",
	},
];
const searchIconSyntax = [
	{
		selector: "JSXElement[openingElement.name.name='InputGroupAddon'] > JSXElement[openingElement.name.name='SearchIcon'], JSXElement[openingElement.name.name='InputGroupAddon'] > JSXElement[openingElement.name.name='span'] > JSXElement[openingElement.name.name='SearchIcon'], JSXElement[openingElement.name.name='InputGroupAddon'] > JSXElement[openingElement.name.name='Icon'] > JSXOpeningElement > JSXAttribute[name.name='render'] JSXElement[openingElement.name.name='SearchIcon']",
		message: "Use InputGroupSearchAddon for search magnifiers so they use color.icon.subtlest.",
	},
	{
		selector: "JSXOpeningElement[name.name=/^(DropdownMenuSearchField|RichTextCommandMenuSearchField)$/] JSXAttribute[name.name='icon'] JSXElement[openingElement.name.name='SearchIcon']",
		message: "Omit the search icon prop; DropdownMenuSearchField supplies the shared color.icon.subtlest magnifier.",
	},
];
const appRestrictedSyntax = [...react19Syntax, ...conditionalRenderSyntax, ...motionTokenSyntax, ...hydrationSafeSyntax, ...capabilitySyntax, ...searchIconSyntax];
const apiRouteRestrictedSyntax = [
	...appRestrictedSyntax,
	{
		selector: "CallExpression[callee.object.name=/^(request|req)$/][callee.property.name='json']",
		message: "Use readJsonBody() from @/app/api/_utils/read-json-body so malformed JSON returns the route's public error shape (api-surfaces.md).",
	},
];

// token-priority.md "Common Mistakes" as checks. Each runs ESLint's own no-restricted-syntax
// under its own id, so its baseline in eslint-suppressions.json is counted separately and
// can only shrink, instead of hiding inside the shared no-restricted-syntax total.
const vpkTokens = {
	rules: {
		"no-popover-perimeter": builtinRules.get("no-restricted-syntax"),
		"no-raw-white-black": builtinRules.get("no-restricted-syntax"),
		"no-tailwind-heading-type": builtinRules.get("no-restricted-syntax"),
		"no-arbitrary-tile-radius": builtinRules.get("no-restricted-syntax"),
		"no-undefined-overlay-shadow": builtinRules.get("no-restricted-syntax"),
		"no-mismatched-underline-color": builtinRules.get("no-restricted-syntax"),
		"no-off-grid-spacing": builtinRules.get("no-restricted-syntax"),
		"no-arbitrary-radius": builtinRules.get("no-restricted-syntax"),
		"no-fractional-border": builtinRules.get("no-restricted-syntax"),
		"no-viewport-type": builtinRules.get("no-restricted-syntax"),
		"no-uppercase-tracking": builtinRules.get("no-restricted-syntax"),
	},
};
// gotchas-ui.md: the root layout's MainLandmark is the page's only main landmark. Its own rule id
// keeps the contract separate from the shared no-restricted-syntax list, which scopes replace wholesale.
const vpkLandmarks = {
	rules: {
		"no-nested-main": builtinRules.get("no-restricted-syntax"),
	},
};
// Whole class names only: opacity overlays such as bg-white/10 stay legal.
const rawWhiteBlackPattern = "(^|[\\s:])bg-(white|black)($|\\s)";
// A Tailwind size from text-xl up combined with a bold weight in one class string is a hand-made heading.
const tailwindHeadingPattern = "(?=.*\\btext-[2-9]?xl\\b)(?=.*\\bfont-(semibold|bold)\\b)";
const tileRadiusPattern = "\\brounded-\\[25%\\]";
// DESIGN.md: an underline is always the color of its text. Only decoration-current may color one; style,
// thickness and box utilities (decoration-dotted, decoration-2, decoration-clone, ...) stay legal.
const underlineColorPattern = "(^|[\\s:])decoration-(?!(current|solid|double|dotted|dashed|wavy|auto|from-font|clone|slice)($|\\s)|\\d|\\[length|\\(length)[a-z\\[(]";
// No `shadow-overlay` utility exists, so the class is a silent no-op: inside an overlay *Content it leaves
// the primitive's shadow-xl (ADS overlay + a second 1px perimeter, a doubled stroke); elsewhere, no shadow.
const undefinedOverlayShadowPattern = "(^|[\\s:])shadow-overlay($|\\s)";
// The catalog's "shadow-overlay" slug (a registry key or id argument) is not a class string.
const undefinedOverlayShadowSelector = `Literal[value=/${undefinedOverlayShadowPattern}/]:not(Property > Literal.key):not(CallExpression > Literal.arguments:first-child), TemplateElement[value.raw=/${undefinedOverlayShadowPattern}/]`;
// DESIGN.md spacing: padding, margin and gap are multiples of 4px or 6px. 10px (*-2.5) and 14px (*-3.5)
// are off that grid; responsive and state prefixes (sm:px-2.5, hover:p-2.5) count too.
const offGridSpacingPattern = "(^|[\\s:])-?(p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y)-(2\\.5|3\\.5|\\[10px\\]|\\[14px\\])($|\\s)";
// DESIGN.md › Radius by component: map a Figma radius to the nearest step, never rounded-[10px].
const arbitraryRadiusPattern = "(^|[\\s:])rounded(-[a-z]{1,2})?-\\[\\d";
// DESIGN.md › Border width: resting borders are 1px; no fractional widths such as 1.5px.
const fractionalBorderPattern = "(^|[\\s:])border(-[a-z]{1,2})?-\\[\\d*\\.\\d+px\\]";
// DESIGN.md › Typography: type sizes come from the scale, never viewport-scaled.
const viewportTypePattern = "(^|[\\s:])text-\\[[^\\]]*(vw|vh|vmin|vmax|clamp\\()";
// DESIGN.md › No all caps or eyebrows: product UI does not uppercase or letter-space text.
const uppercaseTrackingPattern = "(^|[\\s:])((uppercase|tracking-(wide|wider|widest))($|\\s)|tracking-\\[\\d)";
// Art, website, and motion-led stages may opt into expressive type and geometry (DESIGN.md › Signature surfaces).
const productSourceFiles = ["components/projects/**/*.{ts,tsx}", "components/blocks/**/*.{ts,tsx}", "components/ui/**/*.{ts,tsx}", "components/ui-custom/**/*.{ts,tsx}", "components/screen-assistant/**/*.{ts,tsx}"];
const signatureSurfaceIgnores = ["**/finale/**", "**/*.test.{ts,tsx}"];
function classStringSelector(pattern) {
	return `Literal[value=/${pattern}/], TemplateElement[value.raw=/${pattern}/]`;
}

const buttonIconSizing = {
	rules: {
		"no-descendant-svg-size": {
			meta: { type: "problem", schema: [], messages: { nested: "Scope button icon sizing to icon slots or direct children so nested app logos keep their own size." } },
			create(context) {
				const check = (node, value) => {
					if (typeof value === "string" && /\[&_svg\S*\]:size-/u.test(value)) context.report({ node, messageId: "nested" });
				};
				return {
					Literal(node) { check(node, node.value); },
					TemplateElement(node) { check(node, node.value.raw); },
				};
			},
		},
	},
};

const eslintConfig = defineConfig([
	...nextVitals,
	...nextTs,
	{
		files: ["components/ui/button.tsx"],
		plugins: { "vpk-button": buttonIconSizing },
		rules: { "vpk-button/no-descendant-svg-size": "error" },
	},
	{
		files: ["app/**/*.{js,jsx,ts,tsx}", "components/**/*.{js,jsx,ts,tsx}"],
		plugins: { shadcn },
		rules: {
			// Repo-wide contracts only for established policy; the pilot blocks below add the rest.
			"shadcn/no-restyle": ["error", { allow: ["*"], componentImports: ["^@base-ui/react/popover$"], contracts: [overlaySurfaceContract, rawPopoverSurfaceContract, menuRowSeparatorContract] }],
			// Theme-token contracts. A class Tailwind cannot generate, or a color the theme does not
			// declare (`text-danger`, `shadow-raised`), renders nothing, so these catch silent no-ops.
			"shadcn/no-raw-colors": "error",
			// The rich-text editor styles these hooks in its own stylesheets
			// (components/ui-custom/rich-text-editor/*.css), which the linter does not read. The
			// Project Butter activity does the same for its thread rails
			// (components/blocks/jira-work-item/project-butter/activity-thread-rails.css).
			"shadcn/no-unknown-classes": ["error", { allow: [
				"rich-text-*", "tiptap-*", "*-tiptap-*",
				"butter-activity-rows", "butter-pinned-thread-rail", "butter-session-thread-rail", "butter-summary-transition", "butter-thread-disclosure", "butter-thread-rail",
			] }],
			"shadcn/require-static-classes": "error",
			// AGENTS.md: no `bg-[var(--ds-...)]` / `text-[#hex]`; use semantic token classes. Only
			// colors are policy; arbitrary layout sizes (`w-[360px]`, `z-[502]`) stay allowed.
			"shadcn/no-arbitrary-values": ["error", { deny: ["color"] }],
		},
	},
	{
		// Generative art and WebGL scenes pass literal colors to canvas, three.js, and shaders.
		files: ["components/arts/**/*.{js,jsx,ts,tsx}", "components/visual/**/*.{js,jsx,ts,tsx}"],
		rules: { "shadcn/no-raw-colors": "off" },
	},
	{
		// Expand this pilot only after reviewing each consumer's customization.
		files: [
			"components/projects/jira-team-eu26/**/*.{ts,tsx}",
			"components/projects/jira-team-eu26-end/**/*.{ts,tsx}",
			"components/blocks/agent-session-column/**/*.{ts,tsx}",
		],
		settings: {
			shadcn: {
				note: "See DESIGN.md and .agents/rules/component-architecture.md for component ownership and lint maintenance.",
			},
		},
		rules: {
			"shadcn/no-restyle": ["warn", designSystemRestyleOptions],
		},
	},
	{
		files: ["components/blocks/agent-session-column/index.tsx"],
		rules: {
			"shadcn/no-restyle": ["warn", {
				...designSystemRestyleOptions,
				contracts: [
					{
						...buttonRestyleContract,
						// This owner controls hover/focus visibility and the outlined
						// collapsed drag-preview chip. These are lifecycle states,
						// not general Button treatments; preserve their existing proof.
						allow: [
							...buttonRestyleContract.allow,
							"opacity-0", "opacity-100", "transition-opacity",
							"transition-none", "duration-normal", "ease-out-practical",
							"border", "border-border", "bg-surface-overlay", "text-icon-subtle",
						],
					},
					badgeRestyleContract,
					overlaySurfaceContract,
					rawPopoverSurfaceContract,
					menuRowSeparatorContract,
				],
			}],
		},
	},
	{
		files: ["components/blocks/agent-session-column/agent-session-column-header.tsx"],
		rules: {
			"shadcn/no-restyle": ["warn", {
				...designSystemRestyleOptions,
				contracts: [
					{
						...buttonRestyleContract,
						// The collapsed Expand control's gutter hit area stays
						// transparent; its 24px child owns hover and focus paint.
						allow: [
							...buttonRestyleContract.allow,
							"bg-transparent", "focus-visible:border-transparent", "focus-visible:ring-0",
						],
					},
					badgeRestyleContract,
					overlaySurfaceContract,
					rawPopoverSurfaceContract,
					menuRowSeparatorContract,
				],
			}],
		},
	},
	{
		files: ["components/ui/**/*.{js,jsx,ts,tsx}"],
		// Primitives own their styling and compose class strings from props.
		rules: {
			"shadcn/no-restyle": "off",
			"shadcn/no-arbitrary-values": "off",
			"shadcn/require-static-classes": "off",
		},
	},
	// Override default ignores of eslint-config-next.
	globalIgnores([
		// Default ignores of eslint-config-next:
		".next/**",
		"out/**",
		"build/**",
		".expect/**",
		".tmp/**",
		".venv/**",
		"tmp/**",
		"next-env.d.ts",
		"components/blocks/login/**",
		// Vendored Rovo Stage Kit, served as is and replaced whole (its GUIDE.md).
		"public/1p/rovo-stage-kit/**",
		// Vendored upstream figure packages, kept byte for byte (each engine's VENDOR.json and NOTICE.md).
		".agents/skills/vpk-html/scripts/anatomy/vendor/**",
		".agents/skills/vpk-html/scripts/anatomy-gl/vendor/**",
		".agents/skills/vpk-html/scripts/hairline/vendor/**",
	]),
	{
		files: ["**/*.js", "**/*.cjs"],
		rules: {
			"@typescript-eslint/no-require-imports": "off",
		},
	},
	{
		files: ["app/**/*.ts", "app/**/*.tsx", "components/**/*.ts", "components/**/*.tsx"],
		rules: {
			"no-restricted-imports": restrictedImports(),
		},
	},
	{
		files: ["components/projects/rovo/**/*.{js,jsx,ts,tsx}"],
		rules: {
			"no-restricted-imports": restrictedImports({
				group: ["@/components/projects/studio/**"],
				message:
					"Rovo project code must not import Studio internals. Move shared behavior to rovo-core or pass it through a route adapter.",
			}),
		},
	},
	{
		files: ["components/projects/studio/**/*.{js,jsx,ts,tsx}"],
		rules: {
			"no-restricted-imports": restrictedImports({
				group: ["@/components/projects/rovo/**"],
				message:
					"Studio project code must not import Rovo route internals. Move shared behavior to rovo-core or pass it through a route adapter.",
			}),
		},
	},
	{
		// rovo-core is the layer both routes build on, so it must not reach back into either of them
		// (or into sidebar-chat, which itself sits on rovo-core). Route policy enters through adapters,
		// options and callbacks.
		files: ["components/projects/rovo-core/**/*.{js,jsx,ts,tsx}"],
		rules: {
			"no-restricted-imports": restrictedImports({
				group: ["@/components/projects/rovo/**", "@/components/projects/studio/**", "@/components/projects/sidebar-chat/**"],
				message:
					"rovo-core is shared by the Rovo and Studio routes and must not import them or sidebar-chat. Pass route policy in through an adapter, option or callback.",
			}),
		},
	},
	{
		files: [
			"app/contexts/**/*.{js,jsx,ts,tsx}",
			"components/projects/shared/**/*.{js,jsx,ts,tsx}",
			"components/projects/sidebar-chat/**/*.{js,jsx,ts,tsx}",
		],
		rules: {
			"no-restricted-imports": restrictedImports({
				group: ["@/components/projects/rovo/**", "@/components/projects/studio/**"],
				message:
					"Shared app context and shared project code must not depend on route internals. Use rovo-core or a route-owned adapter.",
			}),
		},
	},
	{
		files: ["components/ui/**/*.{js,jsx,ts,tsx}"],
		rules: {
			"no-restricted-imports": restrictedImports({
				group: ["@/app/**", "@/components/projects/**"],
				message:
					"Shared UI primitives must stay generic and must not import app routes or project-specific surfaces.",
			}),
		},
	},
	{
		files: ["components/ui-custom/**/*.{ts,tsx}"],
		rules: {
			"no-restricted-imports": restrictedImports({
				group: ["@/components/blocks/**", "@/components/projects/**"],
				message:
					"ui-custom sits below blocks and projects. Accept the product-specific piece as a prop or move it down into ui-custom.",
			}),
		},
	},
	{
		files: ["components/blocks/**/*.{ts,tsx}"],
		ignores: ["components/blocks/jira-work-item/**"],
		rules: {
			"no-restricted-imports": restrictedImports(blockLayerImportPattern, frozenVariantImportPattern),
		},
	},
	{
		files: ["components/blocks/jira-work-item/**/*.{ts,tsx}"],
		rules: {
			"no-restricted-imports": restrictedImports(blockLayerImportPattern),
		},
	},
	{
		// node:test suites load sources without the @/ resolver, so relative paths stay legal there.
		files: ["**/*.test.{ts,tsx}"],
		rules: {
			"no-restricted-imports": ["error", { paths: appComponentRestrictedImportPaths }],
		},
	},
	{
		files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "hooks/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
		rules: {
			"no-restricted-syntax": ["error", ...appRestrictedSyntax],
		},
	},
	{
		files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "hooks/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
		ignores: ["**/*.test.{ts,tsx}"],
		plugins: { "vpk-tokens": vpkTokens },
		rules: {
			"vpk-tokens/no-popover-perimeter": ["error", {
				selector: "JSXOpeningElement[name.object.name=/^Popover(Primitive)?$/][name.property.name='Popup'] > JSXAttribute[name.name='className'] :matches(Literal[value=/(^|\\s)(rounded|border(-[xysetrbl])?(-([1248]|\\[[^\\s\\]]+\\]))?|ring(-([1248]|\\[[^\\s\\]]+\\]))?)(\\s|$)/], TemplateElement[value.raw=/(^|\\s)(rounded|border(-[xysetrbl])?(-([1248]|\\[[^\\s\\]]+\\]))?|ring(-([1248]|\\[[^\\s\\]]+\\]))?)(\\s|$)/])",
				message: "Use rounded-lg for popovers; overlay elevation provides the edge without a resting border or ring (DESIGN.md).",
			}],
			"vpk-tokens/no-raw-white-black": ["error", {
				selector: classStringSelector(rawWhiteBlackPattern),
				message: "Raw white/black ignores the theme: use bg-surface or bg-bg-neutral-bold (token-priority.md).",
			}],
			"vpk-tokens/no-tailwind-heading-type": ["error", {
				selector: classStringSelector(tailwindHeadingPattern),
				message: "Large bold text takes an ADS composite font: style={{ font: token(\"font.heading.*\") }} or components/ui/heading instead of text-*xl with font-semibold/bold (token-priority.md).",
			}],
			"vpk-tokens/no-arbitrary-tile-radius": ["error", {
				selector: classStringSelector(tileRadiusPattern),
				message: "Use rounded-tile (--ds-radius-tile) instead of rounded-[25%] (token-priority.md).",
			}],
			"vpk-tokens/no-mismatched-underline-color": ["error", {
				selector: classStringSelector(underlineColorPattern),
				message: "An underline takes its text's color: use decoration-current (or color the element) instead of a decoration-<color> class (DESIGN.md).",
			}],
			"vpk-tokens/no-undefined-overlay-shadow": ["error", {
				selector: undefinedOverlayShadowSelector,
				message: "shadow-overlay is not a Tailwind utility (no-op; overlay *Content keeps shadow-xl's doubled 1px stroke). Use shadow-2xl for ADS overlay elevation (DESIGN.md).",
			}],
			"vpk-tokens/no-off-grid-spacing": ["error", {
				selector: classStringSelector(offGridSpacingPattern),
				message: "Spacing is a multiple of 4px or 6px: use 8px (*-2) or 12px (*-3) instead of 10px (*-2.5), 12px or 16px instead of 14px (*-3.5) (DESIGN.md › Spacing rhythm).",
			}],
		},
	},
	{
		files: productSourceFiles,
		ignores: signatureSurfaceIgnores,
		plugins: { "vpk-tokens": vpkTokens },
		rules: {
			"vpk-tokens/no-arbitrary-radius": ["error", {
				selector: classStringSelector(arbitraryRadiusPattern),
				message: "Map the radius to the nearest step (rounded-xs … rounded-2xl, rounded-full, rounded-tile) instead of an arbitrary value (DESIGN.md › Radius by component).",
			}],
			"vpk-tokens/no-fractional-border": ["error", {
				selector: classStringSelector(fractionalBorderPattern),
				message: "Resting borders are 1px (border); 2px only for a selected marker. No fractional widths (DESIGN.md › Border width).",
			}],
			"vpk-tokens/no-viewport-type": ["error", {
				selector: classStringSelector(viewportTypePattern),
				message: "Use the type scale or an ADS font token instead of viewport-scaled text (DESIGN.md › Typography).",
			}],
			"vpk-tokens/no-uppercase-tracking": ["error", {
				selector: classStringSelector(uppercaseTrackingPattern),
				message: "Product UI does not uppercase or letter-space text; use sentence case, or a Lozenge or Tag beside the heading (DESIGN.md › No all caps or eyebrows).",
			}],
		},
	},
	{
		files: ["app/**/*.{jsx,tsx}", "components/**/*.{jsx,tsx}", "hooks/**/*.{jsx,tsx}", "lib/**/*.{jsx,tsx}"],
		ignores: ["components/utils/main-landmark.tsx", "**/*.test.{jsx,tsx}"],
		plugins: { "vpk-landmarks": vpkLandmarks },
		rules: {
			"vpk-landmarks/no-nested-main": ["error", {
				selector: [
					"JSXOpeningElement[name.name='main']",
					"JSXOpeningElement[name.property.name='main']",
					"JSXAttribute[name.name='role'][value.value='main']",
					"JSXAttribute[name.name='role'] > JSXExpressionContainer Literal[value='main']",
					"JSXAttribute[name.name='role'] > JSXExpressionContainer TemplateElement[value.raw='main']",
				].join(", "),
				message: "The root layout's MainLandmark is the page's only main landmark: render a <section> (when the surface holds a <header>) or a <div> instead (gotchas-ui.md).",
			}],
		},
	},
	{
		files: ["app/api/**/*.ts"],
		rules: {
			"no-restricted-syntax": ["error", ...apiRouteRestrictedSyntax],
		},
	},
	{
		// Regex over source text passes when behavior breaks and fails on harmless refactors.
		// Existing assertions are baselined; new proof renders or calls the code.
		files: ["app/**/*.test.{js,mjs,cjs,ts}", "components/**/*.test.{js,mjs,cjs,ts}", "hooks/**/*.test.{js,mjs,cjs,ts}", "lib/**/*.test.{js,mjs,cjs,ts}"],
		rules: {
			"no-restricted-syntax": ["error", {
				selector: "CallExpression[callee.object.name='assert'][callee.property.name=/^(match|doesNotMatch)$/]:matches([arguments.0.name=/SOURCE$/], [arguments.0.callee.name=/^(readFileSync|readProjectFile)$/])",
				message: "Prove behavior instead of matching source text: render and interact with renderComponent() (scripts/lib/render-component.js) or test the pure helper; enforce structure with lint.",
			}],
		},
	},
	{
		// testing.md: a failed assert on a DOM node prints the whole document and can kill the run.
		// Its own rule id keeps the baseline in eslint-suppressions.json counted separately.
		files: [
			"app/**/*.test.{js,mjs,cjs,ts,jsx,tsx}",
			"components/**/*.test.{js,mjs,cjs,ts,jsx,tsx}",
			"hooks/**/*.test.{js,mjs,cjs,ts,jsx,tsx}",
			"lib/**/*.test.{js,mjs,cjs,ts,jsx,tsx}",
			"scripts/lib/render-component.test.js",
		],
		plugins: { "vpk-tests": vpkTests },
		rules: {
			"vpk-tests/no-dom-node-assert": "error",
		},
	},
	{
		// Each worktree has its own port and Portless host; a literal origin silently tests another checkout.
		files: ["tests/**/*.ts"],
		ignores: ["tests/helpers/origin.ts", "tests/helpers/origin.test.ts"],
		rules: {
			"no-restricted-syntax": ["error", {
				selector: "Literal[value=/(127\\.0\\.0\\.1|localhost):[0-9]+|[a-z0-9-]+\\.localhost/], TemplateElement[value.raw=/(127\\.0\\.0\\.1|localhost):[0-9]+|[a-z0-9-]+\\.localhost/]",
				message: "Use appUrl() / resolveAppOrigin() from tests/helpers/origin.ts; a hardcoded port or *.localhost host tests another checkout's server.",
			}],
		},
	},
	{
		// gotchas-ui.md: hidden must be unreachable, and anything clickable must be focusable
		// and operable by keyboard. anchor-is-valid, no-autofocus, and no-noninteractive-tabindex
		// stay off: prototypes use placeholder links, composers autofocus, scroll regions take tabIndex.
		// no-interactive-element-to-noninteractive-role, no-noninteractive-element-interactions,
		// no-noninteractive-element-to-interactive-role and no-static-element-interactions take
		// eslint-plugin-jsx-a11y's own recommended options (copied: the plugin is a transitive
		// dependency of eslint-config-next). Only activation handlers (click, mousedown/up, key)
		// make an element a control; hover, focus and drag handlers track state. Any role written
		// as an expression (role={x ? "button" : undefined}) skips no-static-element-interactions
		// unevaluated, so click-events-have-key-events and interactive-supports-focus are what
		// still guard such elements. canvas role=img, ul/ol role=listbox and iframe onLoad are allowed.
		files: ["app/**/*.{jsx,tsx}", "components/**/*.{jsx,tsx}"],
		rules: {
			"jsx-a11y/alt-text": "error",
			"jsx-a11y/aria-activedescendant-has-tabindex": "error",
			"jsx-a11y/aria-props": "error",
			"jsx-a11y/aria-proptypes": "error",
			"jsx-a11y/aria-role": "error",
			"jsx-a11y/click-events-have-key-events": "error",
			"jsx-a11y/interactive-supports-focus": "error",
			"jsx-a11y/no-aria-hidden-on-focusable": "error",
			"jsx-a11y/no-interactive-element-to-noninteractive-role": ["error", {
				canvas: ["img"],
				tr: ["none", "presentation"],
			}],
			"jsx-a11y/no-noninteractive-element-interactions": ["error", {
				alert: ["onKeyUp", "onKeyDown", "onKeyPress"],
				body: ["onError", "onLoad"],
				dialog: ["onKeyUp", "onKeyDown", "onKeyPress"],
				handlers: ["onClick", "onError", "onLoad", "onMouseDown", "onMouseUp", "onKeyPress", "onKeyDown", "onKeyUp"],
				iframe: ["onError", "onLoad"],
				img: ["onError", "onLoad"],
			}],
			"jsx-a11y/no-noninteractive-element-to-interactive-role": ["error", {
				fieldset: ["radiogroup", "presentation"],
				li: ["menuitem", "menuitemradio", "menuitemcheckbox", "option", "row", "tab", "treeitem"],
				ol: ["listbox", "menu", "menubar", "radiogroup", "tablist", "tree", "treegrid"],
				table: ["grid"],
				td: ["gridcell"],
				ul: ["listbox", "menu", "menubar", "radiogroup", "tablist", "tree", "treegrid"],
			}],
			"jsx-a11y/no-static-element-interactions": ["error", {
				allowExpressionValues: true,
				handlers: ["onClick", "onMouseDown", "onMouseUp", "onKeyPress", "onKeyDown", "onKeyUp"],
			}],
			"jsx-a11y/role-has-required-aria-props": "error",
			"jsx-a11y/role-supports-aria-props": "error",
		},
	},
	{
		settings: {
			react: {
				// eslint-plugin-react's "detect" calls an API ESLint 10 removed.
				version: installedReactVersion,
			},
		},
	},
	{
		// Same file globs eslint-config-next registers its react-hooks and @next plugins for.
		files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
		rules: {
			// Existing violations live in eslint-suppressions.json and may only shrink.
			"react-hooks/immutability": "error",
			"react-hooks/purity": "error",
			"react-hooks/refs": "error",
			"react-hooks/set-state-in-effect": "error",
			"react-hooks/static-components": "error",
			// Only meaningful once the React Compiler is enabled in next.config.ts.
			"react-hooks/preserve-manual-memoization": "off",
			"@typescript-eslint/no-unused-vars": ["error", {
				argsIgnorePattern: "^_",
				caughtErrorsIgnorePattern: "^_",
				destructuredArrayIgnorePattern: "^_",
				ignoreRestSiblings: true,
				varsIgnorePattern: "^_",
			}],
			"@next/next/no-location-assign-relative-destination": "error",
		},
	},
	{
		files: ["components/blocks/dashboard/components/data-table.tsx"],
		rules: {
			"react-hooks/incompatible-library": "off",
		},
	},
]);

export default eslintConfig;
