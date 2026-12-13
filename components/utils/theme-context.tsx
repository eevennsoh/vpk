"use client";

import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";

import {
	DEFAULT_THEME_STORAGE_KEY,
	getStoredTheme,
	isTheme,
	type Theme,
} from "@/components/utils/theme-storage";

export interface ThemeContextType {
	theme: Theme;
	setTheme: (theme: Theme) => void;
	actualTheme: "light" | "dark";
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export interface ThemeWrapperProps {
	children: React.ReactNode;
	defaultTheme?: Theme;
	storageKey?: string;
}

const THEME_SYNC_MESSAGE_TYPE = "vpk:theme-sync";
const DARK_MODE_MEDIA_QUERY = "(prefers-color-scheme: dark)";

const storedThemeListeners = new Map<string, Set<() => void>>();

const notifyStoredThemeListeners = (storageKey: string) => {
	storedThemeListeners.get(storageKey)?.forEach((listener) => listener());
};

const subscribeToStoredTheme = (storageKey: string, onStoreChange: () => void) => {
	let listeners = storedThemeListeners.get(storageKey);
	if (!listeners) {
		listeners = new Set();
		storedThemeListeners.set(storageKey, listeners);
	}
	listeners.add(onStoreChange);

	const handleStorage = (event: StorageEvent) => {
		if (event.key === storageKey || event.key === null) {
			onStoreChange();
		}
	};

	if (typeof window !== "undefined") {
		window.addEventListener("storage", handleStorage);
	}

	return () => {
		listeners?.delete(onStoreChange);
		if (listeners?.size === 0) {
			storedThemeListeners.delete(storageKey);
		}
		if (typeof window !== "undefined") {
			window.removeEventListener("storage", handleStorage);
		}
	};
};

const getServerStoredThemeSnapshot = (): Theme | undefined => undefined;

const getSystemThemeSnapshot = (): "light" | "dark" => {
	if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
		return "light";
	}
	return window.matchMedia(DARK_MODE_MEDIA_QUERY).matches ? "dark" : "light";
};

const getServerSystemThemeSnapshot = (): "light" | "dark" => "light";

const subscribeToSystemTheme = (onStoreChange: () => void) => {
	if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
		return () => {};
	}
	const mediaQuery = window.matchMedia(DARK_MODE_MEDIA_QUERY);
	mediaQuery.addEventListener("change", onStoreChange);
	return () => {
		mediaQuery.removeEventListener("change", onStoreChange);
	};
};

const broadcastThemeToFrames = (theme: Theme) => {
	if (typeof document === "undefined") return;
	const message = { type: THEME_SYNC_MESSAGE_TYPE, theme };
	document.querySelectorAll("iframe").forEach((frame) => {
		try {
			frame.contentWindow?.postMessage(message, window.location.origin);
		} catch {
			// Cross-origin iframe — postMessage to a specific origin fails silently here.
		}
	});
};

const hasMissingThemeStyles = (): boolean => {
	if (typeof document === "undefined" || !document.head) {
		return false;
	}
	return (
		!document.head.querySelector('style[data-theme="light"]')
		|| !document.head.querySelector('style[data-theme="dark"]')
	);
};

export function ThemeWrapper({
	children,
	defaultTheme = "light",
	storageKey = DEFAULT_THEME_STORAGE_KEY,
}: Readonly<ThemeWrapperProps>) {
	// Keep server snapshot aligned with SSR (`defaultTheme`); on client hydration
	// `useSyncExternalStore` resolves the stored preference before paint without
	// triggering a double mount effect or setState-in-effect.
	const subscribeStoredTheme = useCallback(
		(onStoreChange: () => void) => subscribeToStoredTheme(storageKey, onStoreChange),
		[storageKey],
	);
	const getStoredThemeSnapshot = useCallback(
		() => getStoredTheme(storageKey),
		[storageKey],
	);
	const storedTheme = useSyncExternalStore(
		subscribeStoredTheme,
		getStoredThemeSnapshot,
		getServerStoredThemeSnapshot,
	);
	const systemTheme = useSyncExternalStore(
		subscribeToSystemTheme,
		getSystemThemeSnapshot,
		getServerSystemThemeSnapshot,
	);

	// Fallback / iframe-message override when a theme arrives via `postMessage`
	// or when `localStorage` is unavailable.
	const [themeOverride, setThemeOverride] = useState<{ key: string; value: Theme } | null>(null);

	const theme: Theme = themeOverride?.key === storageKey
		? themeOverride.value
		: (storedTheme ?? defaultTheme);
	const actualTheme: "light" | "dark" = theme === "system" ? systemTheme : theme;

	const needsGlobalThemeSyncRef = useRef(false);

	// Sync DOM color-mode attributes immediately on every render/toggle, and
	// lazy-load `@atlaskit/tokens/set-global-theme` only when SSR theme styles
	// are absent or after an explicit theme change / cross-document sync.
	useEffect(() => {
		let cancelled = false;
		let unbind: (() => void) | undefined;

		// During hydration's first commit `useSyncExternalStore` still holds the
		// server snapshot (`defaultTheme`); reading the client's stored/system
		// theme directly prevents briefly overwriting `PreHydrationScript`'s
		// dark-mode root attributes back to light.
		const effectiveTheme: Theme = themeOverride?.key === storageKey
			? themeOverride.value
			: (getStoredTheme(storageKey) ?? theme);
		const effectiveActualTheme: "light" | "dark" =
			effectiveTheme === "system" ? getSystemThemeSnapshot() : effectiveTheme;

		if (typeof document !== "undefined") {
			const root = document.documentElement;
			root.setAttribute("data-color-mode", effectiveActualTheme);
			root.classList.remove("light", "dark");
			root.classList.add(effectiveActualTheme);
			root.style.colorScheme = effectiveActualTheme;
		}

		if (needsGlobalThemeSyncRef.current || hasMissingThemeStyles()) {
			void import("@atlaskit/tokens/set-global-theme")
				.then(({ setGlobalTheme }) => {
					if (cancelled) return undefined;
					return setGlobalTheme({
						colorMode: effectiveTheme === "system" ? "auto" : effectiveTheme,
						light: "light",
						dark: "dark",
						spacing: "spacing",
						typography: "typography",
						shape: "shape",
					});
				})
				.then((nextUnbind) => {
					if (cancelled) {
						nextUnbind?.();
					} else {
						unbind = nextUnbind;
					}
				})
				.catch(() => {
					// Root theme attributes are already applied synchronously above.
				});
		}

		return () => {
			cancelled = true;
			unbind?.();
		};
	}, [actualTheme, storageKey, theme, themeOverride]);

	// Sync theme across documents:
	// - `storage` clears any prior iframe override so the latest tab write wins.
	// - `message` handles parent <-> iframe, where storage events are unreliable.
	useEffect(() => {
		const handleStorage = (event: StorageEvent) => {
			if (event.key !== storageKey && event.key !== null) return;
			needsGlobalThemeSyncRef.current = true;
			setThemeOverride((current) => (current?.key === storageKey ? null : current));
		};

		const handleMessage = (event: MessageEvent) => {
			if (event.origin !== window.location.origin) return;
			const data = event.data as { type?: unknown; theme?: unknown } | null;
			if (data?.type === THEME_SYNC_MESSAGE_TYPE && typeof data.theme === "string" && isTheme(data.theme)) {
				needsGlobalThemeSyncRef.current = true;
				setThemeOverride({ key: storageKey, value: data.theme });
			}
		};

		window.addEventListener("storage", handleStorage);
		window.addEventListener("message", handleMessage);
		return () => {
			window.removeEventListener("storage", handleStorage);
			window.removeEventListener("message", handleMessage);
		};
	}, [storageKey]);

	// Update theme and persist to localStorage
	const updateTheme = useCallback((newTheme: Theme) => {
		needsGlobalThemeSyncRef.current = true;
		if (typeof window !== "undefined") {
			let persisted = false;
			try {
				window.localStorage.setItem(storageKey, newTheme);
				persisted = getStoredTheme(storageKey) === newTheme;
			} catch {
				persisted = false;
			}

			if (persisted) {
				setThemeOverride((current) => (current?.key === storageKey ? null : current));
				notifyStoredThemeListeners(storageKey);
			} else {
				setThemeOverride({ key: storageKey, value: newTheme });
			}
			broadcastThemeToFrames(newTheme);
		} else {
			setThemeOverride({ key: storageKey, value: newTheme });
		}
	}, [storageKey]);

	const value = useMemo<ThemeContextType>(() => ({
		theme,
		setTheme: updateTheme,
		actualTheme,
	}), [actualTheme, theme, updateTheme]);

	return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
	const context = use(ThemeContext);
	if (context === undefined) {
		throw new Error("useTheme must be used within a ThemeWrapper");
	}
	return context;
}
