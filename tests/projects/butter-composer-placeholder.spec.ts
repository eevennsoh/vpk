import { expect, test } from "@playwright/test";
import { appUrl } from "@/tests/helpers/origin";

test("Backspace keeps the instruction hint in place before removing the agent mention", async ({ page }) => {
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Duplicative sessions" }).click();
	await page.getByRole("button", { name: "Close gallery" }).click();
	await page.keyboard.press("m");
	const editor = page.getByRole("textbox", { name: "Comment editor" });
	await editor.pressSequentially("@Claude");
	await page.getByRole("listbox", { name: "Mention" }).getByRole("option", { name: "Claude", exact: true }).click();
	const input = editor.locator("xpath=..");
	const paragraph = editor.locator("p");
	await expect(input).not.toHaveAttribute("data-empty", "true");
	await expect.poll(() => paragraph.evaluate((node) => getComputedStyle(node, "::before").content)).toBe("none");
	await expect(input).toHaveAttribute("data-instruction-placeholder", "true");
	const emptyInstruction = await paragraph.textContent();
	expect(emptyInstruction ?? "").not.toContain("Give an instruction");
	expect(emptyInstruction ?? "").not.toContain("write your instructions");
	await editor.pressSequentially("abc");
	await expect(input).not.toHaveAttribute("data-instruction-placeholder");
	for (let index = 0; index < 3; index++) await editor.press("Backspace");
	await expect(input).toHaveAttribute("data-instruction-placeholder", "true");
	await editor.press("Backspace");
	expect(await paragraph.textContent()).toBe(emptyInstruction);
	await expect(editor.locator('.ProseMirror-selectednode [data-mention-category="subagent"]')).toHaveText("Claude");
	await expect(editor.locator(".ProseMirror-selectednode .rich-text-mention-chip")).toHaveCSS("box-shadow", /0px 0px 0px 2px/u);
	await expect(input).toHaveAttribute("data-instruction-placeholder", "true");
	const metrics = await editor.evaluate((element) => {
		const paragraph = element.querySelector("p");
		const mention = element.querySelector(".rich-text-mention-chip");
		const scrollport = element.parentElement;
		if (!paragraph || !mention || !scrollport) throw new Error("Missing mention paragraph or scrollport");
		const chip = mention.getBoundingClientRect();
		const viewport = scrollport.getBoundingClientRect();
		const viewportLeft = viewport.left + scrollport.clientLeft;
		const viewportTop = viewport.top + scrollport.clientTop;
		return {
			paragraphHeight: paragraph.getBoundingClientRect().height,
			lineHeight: parseFloat(getComputedStyle(paragraph).lineHeight),
			ringClearance: Math.min(
				chip.left - viewportLeft,
				chip.top - viewportTop,
				viewportLeft + scrollport.clientWidth - chip.right,
				viewportTop + scrollport.clientHeight - chip.bottom,
			),
		};
	});
	expect(metrics.paragraphHeight).toBeLessThanOrEqual(metrics.lineHeight + 2);
	expect(metrics.ringClearance).toBeGreaterThanOrEqual(2);
	await editor.press("Backspace");
	await expect(editor).toHaveText("");
	await expect(editor).toBeFocused();
	await expect(input).not.toHaveAttribute("data-instruction-placeholder");
	await expect(input).toHaveAttribute("data-empty", "true");
	await expect(page.getByRole("list", { name: "Choose a session" })).toBeHidden();
});
