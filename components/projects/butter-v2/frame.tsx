import { cn } from "@/lib/utils";

export function ButterV2Frame({ src, label, className }: Readonly<{ src: string; label?: string; className?: string }>) {
	return (
		<iframe
			allow="clipboard-write"
			aria-label={label}
			className={cn("block h-dvh w-full border-0", className)}
			referrerPolicy="no-referrer"
			sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
			src={src}
			suppressHydrationWarning
			title="Full Butter"
		/>
	);
}
