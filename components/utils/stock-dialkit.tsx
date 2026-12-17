"use client";

import { createDialRoot, type DialTheme } from "dialkit/vanilla";
import { useLayoutEffect } from "react";

import "dialkit/styles.css";

let mounted: { host: HTMLElement; root: ReturnType<typeof createDialRoot>; users: number } | undefined;

export function StockDialKit({ theme = "system" }: Readonly<{ theme?: DialTheme }>) {
	useLayoutEffect(() => {
		if (!mounted) {
			const host = document.createElement("section");
			host.setAttribute("aria-label", "DialKit controls");
			document.body.append(host);
			mounted = {
				host,
				root: createDialRoot({ target: host, mode: "popover", position: "bottom-right", hookName: "useDialKit" }),
				users: 0,
			};
		}
		const surface = mounted;
		surface.users += 1;
		return () => {
			surface.users -= 1;
			if (surface.users > 0) return;
			surface.root.destroy();
			surface.host.remove();
			mounted = undefined;
		};
	}, []);

	useLayoutEffect(() => {
		mounted?.root.update({ theme });
	}, [theme]);

	return null;
}
