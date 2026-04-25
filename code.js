/// <reference types="@figma/plugin-typings" />
figma.showUI(__html__, { width: 360, height: 420 });
// Load saved API key and send to UI on startup
figma.clientStorage.getAsync("gemini-api-key").then((key) => {
    if (key)
        figma.ui.postMessage({ type: "loadKey", key });
});
figma.ui.onmessage = async (msg) => {
    if (msg.type === "saveKey") {
        await figma.clientStorage.setAsync("gemini-api-key", msg.key);
        return;
    }
    if (msg.type === "translate") {
        const nodes = figma.currentPage.selection;
        const textNodes = nodes.filter((n) => n.type === "TEXT");
        if (textNodes.length === 0) {
            figma.ui.postMessage({ type: "error", message: "Select at least one text layer." });
            return;
        }
        const texts = textNodes.map((n) => ({ id: n.id, text: n.characters }));
        figma.ui.postMessage({ type: "texts", texts, targetLang: msg.targetLang });
    }
    if (msg.type === "bulk") {
        const nodes = figma.currentPage.selection;
        const frames = nodes.filter((n) => n.type === "FRAME");
        if (frames.length === 0) {
            figma.ui.postMessage({ type: "error", message: "Select at least one frame." });
            return;
        }
        function findTextNodes(node) {
            if (node.type === "TEXT")
                return [node];
            if ("children" in node) {
                const results = [];
                for (const child of node.children) {
                    results.push(...findTextNodes(child));
                }
                return results;
            }
            return [];
        }
        const frameData = frames.map((f) => ({
            frameId: f.id,
            frameName: f.name,
            texts: findTextNodes(f).map((t) => ({ id: t.id, text: t.characters }))
        }));
        figma.ui.postMessage({ type: "bulkTexts", frames: frameData, targetLang: msg.targetLang, langCode: msg.langCode });
    }
    if (msg.type === "bulkTranslated") {
        for (const frame of msg.frames) {
            // Update text nodes
            for (const item of frame.texts) {
                const node = figma.getNodeById(item.id);
                if (!node)
                    continue;
                await figma.loadFontAsync(node.fontName);
                node.characters = item.translated;
            }
            // Rename the frame
            const frameNode = figma.getNodeById(frame.frameId);
            if (frameNode) {
                frameNode.name = frame.newName;
            }
        }
        figma.ui.postMessage({ type: "done", count: msg.frames.length });
    }
    if (msg.type === "translated") {
        for (const item of msg.results) {
            const node = figma.getNodeById(item.id);
            if (!node)
                continue;
            await figma.loadFontAsync(node.fontName);
            node.characters = item.translated;
        }
        figma.ui.postMessage({ type: "done", count: msg.results.length });
    }
    if (msg.type === "cancel") {
        figma.closePlugin();
    }
};
