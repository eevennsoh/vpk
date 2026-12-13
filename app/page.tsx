import { token } from "@/lib/tokens";
import { WebsiteSidebarNav } from "@/components/website/website-sidebar-nav";
import { WebsiteHeader } from "@/components/website/website-header";
import { CategoryTabs } from "@/components/website/category-tabs";
import { CATEGORY_TAB_OPTIONS } from "@/app/data/category-tabs";
import { WEBSITE_STATIC_PAGES, WEBSITE_NAV_SECTIONS } from "@/app/data/website-sidebar-nav";
import { HomeProjectsSection } from "@/app/home-projects-section";
import { getProjectComponentsWithUpdatedAt } from "@/lib/project-component-updated";
import { getWebsiteLastUpdatedAt } from "@/lib/website-last-updated";

export default function Home() {
	const lastUpdatedAt = getWebsiteLastUpdatedAt();
	const projectComponents = getProjectComponentsWithUpdatedAt();

	return (
		<>
			<WebsiteSidebarNav staticPages={WEBSITE_STATIC_PAGES} sections={WEBSITE_NAV_SECTIONS} logoText="VPK" />

			<div
				className="website-main-content flex flex-col"
				style={{
					minHeight: "100vh",
					backgroundColor: token("elevation.surface"),
				}}
			>
				<WebsiteHeader
					packageName="@vpk"
					lastUpdatedAt={lastUpdatedAt}
					leftContent={<CategoryTabs activeCategory="projects" options={CATEGORY_TAB_OPTIONS} />}
				/>

				<div className="flex flex-1 flex-col">
					<HomeProjectsSection projectComponents={projectComponents} />
				</div>
			</div>
		</>
	);
}
