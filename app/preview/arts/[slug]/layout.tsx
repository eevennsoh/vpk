import type { Metadata } from "next";
import {
	AWAKE_GOOGLE_FONTS_HREF,
	GoogleFontsStylesheet,
} from "@/components/utils/google-fonts-stylesheet";
import { getCategoryPreviewMetadata, type PreviewLayoutProps } from "@/app/preview/_shared/preview-metadata";

export async function generateMetadata({ params }: PreviewLayoutProps): Promise<Metadata> {
	return getCategoryPreviewMetadata(params, "arts");
}

export default async function PreviewArtsLayout({ children, params }: Readonly<PreviewLayoutProps>) {
	const { slug } = await params;

	return (
		<>
			{slug === "awake" ? <GoogleFontsStylesheet href={AWAKE_GOOGLE_FONTS_HREF} /> : null}
			{children}
		</>
	);
}
