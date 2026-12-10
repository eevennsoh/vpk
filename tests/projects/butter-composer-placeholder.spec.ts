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
	await expect(input).toHaveAttribute("data-instruction-placeholder", "true");
	const emptyInstruction = await paragraph.textContent();
	await editor.pressSequentially("abc");
	await expect(input).not.toHaveAttribute("data-instruction-placeholder");
	for (let index = 0; index < 3; index++) await editor.press("Backspace");
	await expect(input).toHaveAttribute("data-instruction-placeholder", "true");
	await editor.press("Backspace");
	expect(await paragraph.textContent()).toBe(emptyInstruction);
	await expect(editor.locator('.ProseMirror-selectednode [data-mention-category="subagent"]')).toHaveText("Claude");
	await expect(input).toHaveAttribute("data-instruction-placeholder", "true");
	const metrics = await editor.evaluate((element) => {
		const paragraph = element.querySelector("p");
		const mention = element.querySelector('[data-mention-category="subagent"]');
		if (!paragraph || !mention) throw new Error("Missing mention paragraph");
		return { paragraphHeight: paragraph.getBoundingClientRect().height, lineHeight: parseFloat(getComputedStyle(paragraph).lineHeight) };
	});
	expect(metrics.paragraphHeight).toBeLessThanOrEqual(metrics.lineHeight + 2);
	await editor.press("Backspace");
	await expect(editor).toHaveText("");
	await expect(editor).toBeFocused();
	await expect(input).not.toHaveAttribute("data-instruction-placeholder");
	await expect(input).toHaveAttribute("data-empty", "true");
	await expect(page.getByRole("list", { name: "Choose a session" })).toBeHidden();
});
