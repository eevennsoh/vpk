"use client";

// oxlint-disable react-doctor/no-multi-comp -- This module intentionally colocates coupled component parts as a compound component or demo surface API.

import { type Theme } from "@/components/utils/theme-storage";
import { ThemeWrapper, useTheme } from "@/components/utils/theme-context";
import DevicesIcon from "@atlaskit/icon/core/devices";
import ThemeIcon from "@atlaskit/icon/core/theme";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

export { ThemeWrapper, useTheme };

// Theme toggle component for easy integration
interface ThemeToggleProps {
	className?: string;
	label?: string;
	appearance?: "button" | "menu-item";
}

export function ThemeToggle({ className, label, appearance = "button" }: Readonly<ThemeToggleProps> = {}) {
	const { theme, setTheme } = useTheme();

	const handleToggle = () => {
		if (theme === "light") {
			setTheme("dark");
		} else if (theme === "dark") {
			setTheme("system");
		} else {
			setTheme("light");
		}
	};

	function getThemeLabel() {
		if (theme === "light") return "Light theme";
		if (theme === "dark") return "Dark theme";
		return "System theme";
	}

	const themeLabel = getThemeLabel();
	const accessibleLabel = label ? `${label}: ${themeLabel}` : themeLabel;
	const icon = theme === "system"
		? <DevicesIcon label="" />
		: <ThemeIcon label="" />;

	if (appearance === "menu-item") {
		return (
			<DropdownMenuItem
				aria-label={accessibleLabel}
				className={className}
				closeOnClick={false}
				elemAfter={icon}
				onSelect={handleToggle}
			>
				{label ?? themeLabel}
			</DropdownMenuItem>
		);
	}

	return (
		<Button
			aria-label={accessibleLabel}
			className={className}
			onClick={handleToggle}
			variant="ghost"
			size={label ? "default" : "icon"}
		>
			{label ? <span>{label}</span> : null}
			{icon}
		</Button>
	);
}

// Theme selector dropdown component
const themeOptions = [
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
	{ value: "system", label: "System" },
] as const;

export function ThemeSelector() {
	const { theme, setTheme } = useTheme();

	const selectedOption = themeOptions.find((opt) => opt.value === theme);

	return (
		<Select
			value={selectedOption?.value}
			onValueChange={(nextValue) => setTheme(nextValue as Theme)}
		>
			<SelectTrigger aria-label="Select theme">
				<SelectValue placeholder="Select theme" />
			</SelectTrigger>
			<SelectContent>
				{themeOptions.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
