const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { accessibleName, renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

function renderSidebar(selectedItem = "Overview") {
	return renderComponent({
		source: `import { AdminExpandableSection } from "@/components/blocks/product-sidebar/variants/admin-sidebar-items";
import { ADMIN_NAV_SECTIONS } from "@/components/blocks/product-sidebar/data/admin-navigation";
export default function SidebarHarness({ selectedItem }) {
	return <AdminExpandableSection section={ADMIN_NAV_SECTIONS.find((section) => section.label === "Security")} selectedItem={selectedItem} onSelectItem={() => {}} />;
}`,
		props: { selectedItem },
	});
}

async function activate(view, button, method) {
	if (method === "click") {
		await view.click(button);
	} else {
		await view.focus(button);
		assert.equal(view.isFocused(button), true);
		await view.press(button, method);
	}
}

function assertSidebarState(view, label, childName, expanded) {
	const button = view.getByRole("button", { name: label });
	assert.equal(accessibleName(button), label);
	assert.equal(button.getAttribute("aria-expanded"), String(expanded));
	assert.equal(view.queryByRole("button", { name: childName }) !== null, expanded);
	assert.equal(view.tabOrder().includes(childName), expanded);
}

test("admin sidebar root disclosure shows and hides children with pointer, Enter and Space", async () => {
	const view = await renderSidebar();
	for (const method of ["click", "Enter", " "]) {
		assertSidebarState(view, "Security", "Security guide", false);
		assert.equal(view.queryByRole("button", { name: "User security" }) === null, true);
		await activate(view, view.getByRole("button", { name: "Security" }), method);
		assertSidebarState(view, "Security", "Security guide", true);
		assertSidebarState(view, "User security", "Authentication policies", false);
		await activate(view, view.getByRole("button", { name: "Security" }), method);
		assertSidebarState(view, "Security", "Security guide", false);
	}
});

test("admin sidebar nested disclosure shows and hides children with pointer, Enter and Space", async () => {
	const view = await renderSidebar();
	await view.click(view.getByRole("button", { name: "Security" }));
	for (const method of ["click", "Enter", " "]) {
		assertSidebarState(view, "User security", "Authentication policies", false);
		await activate(view, view.getByRole("button", { name: "User security" }), method);
		assertSidebarState(view, "User security", "Authentication policies", true);
		await activate(view, view.getByRole("button", { name: "User security" }), method);
		assertSidebarState(view, "User security", "Authentication policies", false);
		assertSidebarState(view, "Security", "Security guide", true);
	}
});

test("selected admin sidebar branches can still be collapsed and reopened", async () => {
	const view = await renderSidebar("Authentication policies");
	assertSidebarState(view, "Security", "Security guide", true);
	assertSidebarState(view, "User security", "Authentication policies", true);
	await activate(view, view.getByRole("button", { name: "User security" }), "Enter");
	assertSidebarState(view, "User security", "Authentication policies", false);
	await view.click(view.getByRole("button", { name: "User security" }));
	assertSidebarState(view, "User security", "Authentication policies", true);
	await activate(view, view.getByRole("button", { name: "Security" }), " ");
	assertSidebarState(view, "Security", "Security guide", false);
	await view.click(view.getByRole("button", { name: "Security" }));
	assertSidebarState(view, "User security", "Authentication policies", true);
});

function assertAuditState(view, expanded) {
	const label = `${expanded ? "Collapse" : "Expand"} User created`;
	const button = view.getByRole("button", { name: label });
	assert.equal(accessibleName(button), label);
	assert.equal(button.getAttribute("aria-expanded"), String(expanded));
	for (const detail of [
		"Details: New user account created with standard permissions",
		"IP address: 192.168.1.100",
		"Full timestamp: 2024-12-15T10:30:00Z",
	]) assert.equal(view.queryByText(detail) !== null, expanded, detail);
	assert.equal(view.queryByRole("cell", { name: /^Details: New user account created with standard permissions/u }) !== null, expanded);
	assert.equal(view.getByRole("button", { name: "Expand Settings updated" }).getAttribute("aria-expanded"), "false");
}

test("audit log row disclosure shows and hides details with pointer, Enter and Space", async () => {
	const view = await renderComponent({
		entry: "components/projects/admin/components/audit-log-view.tsx",
		exportName: "AuditLogView",
	});
	for (const method of ["click", "Enter", " "]) {
		assertAuditState(view, false);
		await activate(view, view.getByRole("button", { name: "Expand User created" }), method);
		assertAuditState(view, true);
		await activate(view, view.getByRole("button", { name: "Collapse User created" }), method);
		assertAuditState(view, false);
	}
});
