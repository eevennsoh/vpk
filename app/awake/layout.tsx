import type { Metadata } from "next";
import {
	AWAKE_GOOGLE_FONTS_HREF,
	GoogleFontsStylesheet,
} from "@/components/utils/google-fonts-stylesheet";
import { getArtPageTitle } from "@/lib/project-page-title";

const title = getArtPageTitle("awake");

export const metadata: Metadata = {
	title,
	openGraph: {
		title: `${title} — VPK`,
	},
};

export default function AwakeLayout({ children }: { children: React.ReactNode }) {
	return (
		<>
			<GoogleFontsStylesheet href={AWAKE_GOOGLE_FONTS_HREF} />
			{children}
		</>
	);
}
