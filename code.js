/// <reference types="@figma/plugin-typings" />
figma.showUI(__html__, { width: 360, height: 480 });
// Load saved API key and send to UI on startup
figma.clientStorage.getAsync("gemini-api-key").then((key) => {
    if (key)
        figma.ui.postMessage({ type: "loadKey", key });
});
function serializeTextNode(node) {
    const segments = node.getStyledTextSegments([
        'fills',
        'fontName',
        'fontSize',
        'textDecoration',
        'textCase',
        'letterSpacing',
        'lineHeight'
    ]);
    const uniqueStyles = [];
    function getStyleIndex(seg) {
        for (let i = 0; i < uniqueStyles.length; i++) {
            const s = uniqueStyles[i];
            if (JSON.stringify(s.fills) === JSON.stringify(seg.fills) &&
                JSON.stringify(s.fontName) === JSON.stringify(seg.fontName) &&
                s.fontSize === seg.fontSize &&
                s.textDecoration === seg.textDecoration &&
                s.textCase === seg.textCase &&
                JSON.stringify(s.letterSpacing) === JSON.stringify(seg.letterSpacing) &&
                JSON.stringify(s.lineHeight) === JSON.stringify(seg.lineHeight)) {
                return i;
            }
        }
        uniqueStyles.push({
            fills: seg.fills,
            fontName: seg.fontName,
            fontSize: seg.fontSize,
            textDecoration: seg.textDecoration,
            textCase: seg.textCase,
            letterSpacing: seg.letterSpacing,
            lineHeight: seg.lineHeight
        });
        return uniqueStyles.length - 1;
    }
    // Map each segment to its style index
    const segData = segments.map(seg => ({
        start: seg.start,
        end: seg.end,
        characters: seg.characters,
        styleIndex: getStyleIndex(seg)
    }));
    // Calculate default style index (style index with the most characters)
    const charCounts = new Array(uniqueStyles.length).fill(0);
    for (const seg of segData) {
        charCounts[seg.styleIndex] += seg.end - seg.start;
    }
    let defaultStyleIndex = 0;
    let maxChars = 0;
    for (let i = 0; i < charCounts.length; i++) {
        if (charCounts[i] > maxChars) {
            maxChars = charCounts[i];
            defaultStyleIndex = i;
        }
    }
    // Construct tagged text
    let taggedText = "";
    for (const seg of segData) {
        const chars = seg.characters;
        if (seg.styleIndex === defaultStyleIndex) {
            taggedText += chars;
        }
        else {
            // Check if it is purely whitespace/newlines
            if (/^\s*$/.test(chars)) {
                taggedText += chars;
            }
            else {
                // Trim leading and trailing whitespace to wrap only the content
                const match = chars.match(/^(\s*)([\s\S]*?)(\s*)$/);
                if (match) {
                    const leading = match[1];
                    const content = match[2];
                    const trailing = match[3];
                    taggedText += leading + `<style-${seg.styleIndex}>` + content + `</style-${seg.styleIndex}>` + trailing;
                }
                else {
                    taggedText += chars; // fallback
                }
            }
        }
    }
    return {
        taggedText,
        uniqueStyles,
        defaultStyleIndex
    };
}
function getSerializationData(node) {
    try {
        return serializeTextNode(node);
    }
    catch (e) {
        console.error("Failed to serialize text node styling: ", e);
        // Fallback: single default style
        const defaultStyle = {
            fills: node.fills,
            fontName: node.fontName,
            fontSize: node.fontSize,
            textDecoration: node.textDecoration,
            textCase: node.textCase,
            letterSpacing: node.letterSpacing,
            lineHeight: node.lineHeight
        };
        return {
            taggedText: node.characters,
            uniqueStyles: [defaultStyle],
            defaultStyleIndex: 0
        };
    }
}
async function deserializeAndApply(node, taggedText, uniqueStyles, defaultStyleIndex) {
    // 1. Parse ranges
    const tagRegex = /<style-(\d+)>(.*?)<\/style-\1>/g;
    let cleanText = "";
    let lastIndex = 0;
    const ranges = [];
    let match;
    while ((match = tagRegex.exec(taggedText)) !== null) {
        const matchIndex = match.index;
        const tagContent = match[2];
        const styleIndex = parseInt(match[1], 10);
        cleanText += taggedText.substring(lastIndex, matchIndex);
        const start = cleanText.length;
        cleanText += tagContent;
        const end = cleanText.length;
        ranges.push({ start, end, styleIndex });
        lastIndex = tagRegex.lastIndex;
    }
    cleanText += taggedText.substring(lastIndex);
    // 2. Load all unique fonts we will need
    const fontsToLoad = new Set();
    // Add all style fonts
    for (const style of uniqueStyles) {
        if (style.fontName && typeof style.fontName === 'object' && 'family' in style.fontName) {
            fontsToLoad.add(JSON.stringify(style.fontName));
        }
    }
    // Add any current fonts on the node (in case they differ)
    try {
        const currentSegments = node.getStyledTextSegments(['fontName']);
        for (const seg of currentSegments) {
            if (seg.fontName && typeof seg.fontName === 'object' && 'family' in seg.fontName) {
                fontsToLoad.add(JSON.stringify(seg.fontName));
            }
        }
    }
    catch (e) { }
    // Load the fonts asynchronously
    for (const fontStr of fontsToLoad) {
        try {
            await figma.loadFontAsync(JSON.parse(fontStr));
        }
        catch (e) {
            console.error("Failed to load font: ", fontStr, e);
        }
    }
    // 3. Set text characters (this resets styling to the style of the first character)
    node.characters = cleanText;
    // 4. Apply default style to the whole text node first
    const defaultStyle = uniqueStyles[defaultStyleIndex];
    if (defaultStyle) {
        node.fills = defaultStyle.fills;
        node.fontName = defaultStyle.fontName;
        node.fontSize = defaultStyle.fontSize;
        if (defaultStyle.textDecoration)
            node.textDecoration = defaultStyle.textDecoration;
        if (defaultStyle.textCase)
            node.textCase = defaultStyle.textCase;
        if (defaultStyle.letterSpacing)
            node.letterSpacing = defaultStyle.letterSpacing;
        if (defaultStyle.lineHeight)
            node.lineHeight = defaultStyle.lineHeight;
    }
    // 5. Apply range styles
    for (const range of ranges) {
        const style = uniqueStyles[range.styleIndex];
        if (style && range.start < range.end && range.end <= cleanText.length) {
            try {
                node.setRangeFills(range.start, range.end, style.fills);
                node.setRangeFontName(range.start, range.end, style.fontName);
                node.setRangeFontSize(range.start, range.end, style.fontSize);
                if (style.textDecoration)
                    node.setRangeTextDecoration(range.start, range.end, style.textDecoration);
                if (style.textCase)
                    node.setRangeTextCase(range.start, range.end, style.textCase);
                if (style.letterSpacing)
                    node.setRangeLetterSpacing(range.start, range.end, style.letterSpacing);
                if (style.lineHeight)
                    node.setRangeLineHeight(range.start, range.end, style.lineHeight);
            }
            catch (err) {
                console.error(`Failed to set style range for ${range.start}-${range.end}: `, err);
            }
        }
    }
}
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
        const texts = textNodes.map((n) => {
            const serial = getSerializationData(n);
            return {
                id: n.id,
                text: serial.taggedText,
                uniqueStyles: serial.uniqueStyles,
                defaultStyleIndex: serial.defaultStyleIndex
            };
        });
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
            texts: findTextNodes(f).map((t) => {
                const serial = getSerializationData(t);
                return {
                    id: t.id,
                    text: serial.taggedText,
                    uniqueStyles: serial.uniqueStyles,
                    defaultStyleIndex: serial.defaultStyleIndex
                };
            })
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
                await deserializeAndApply(node, item.translated, item.uniqueStyles, item.defaultStyleIndex);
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
            await deserializeAndApply(node, item.translated, item.uniqueStyles, item.defaultStyleIndex);
        }
        figma.ui.postMessage({ type: "done", count: msg.results.length });
    }
    if (msg.type === "exportZip") {
        const nodes = figma.currentPage.selection;
        if (nodes.length === 0) {
            figma.ui.postMessage({ type: "error", message: "Select at least one frame or group to export." });
            return;
        }
        const exportItems = [];
        const exportedIds = new Set();
        function isContainer(node) {
            if ("children" in node && node.children.length > 0) {
                return node.children.some(child => child.type === "FRAME" ||
                    child.type === "GROUP" ||
                    child.type === "COMPONENT" ||
                    child.type === "INSTANCE");
            }
            return false;
        }
        async function processNode(node, forceFolder) {
            if (exportedIds.has(node.id))
                return;
            if (!forceFolder && isContainer(node)) {
                // Treat as a language folder container
                const folderName = node.name.trim();
                const container = node;
                for (const child of container.children) {
                    if (child.type === "FRAME" ||
                        child.type === "GROUP" ||
                        child.type === "COMPONENT" ||
                        child.type === "INSTANCE") {
                        await processNode(child, folderName);
                    }
                }
            }
            else {
                // Treat as a screenshot frame itself
                if (node.type === "FRAME" ||
                    node.type === "GROUP" ||
                    node.type === "COMPONENT" ||
                    node.type === "INSTANCE") {
                    exportedIds.add(node.id);
                    let folderName = forceFolder || "";
                    let fileName = node.name.trim();
                    if (!folderName) {
                        // Use parent name if parent is not the page
                        if (node.parent && node.parent.type !== "PAGE") {
                            folderName = node.parent.name.trim();
                        }
                        else {
                            folderName = "screenshots";
                        }
                    }
                    // Ensure fileName has a .jpg extension
                    if (!/\.jpe?g$/i.test(fileName)) {
                        fileName += ".jpg";
                    }
                    try {
                        const bytes = await node.exportAsync({
                            format: 'JPG',
                            constraint: { type: 'SCALE', value: 1 }
                        });
                        exportItems.push({
                            folder: folderName,
                            filename: fileName,
                            bytes: bytes
                        });
                    }
                    catch (err) {
                        console.error(`Failed to export node ${node.name}: `, err);
                    }
                }
            }
        }
        for (const node of nodes) {
            await processNode(node);
        }
        if (exportItems.length === 0) {
            figma.ui.postMessage({ type: "error", message: "No exportable frames or groups found in selection." });
            return;
        }
        // Pass the exported byte arrays to the UI for zip generation
        const payload = exportItems.map(item => ({
            folder: item.folder,
            filename: item.filename,
            bytes: item.bytes.buffer // Pass ArrayBuffer
        }));
        figma.ui.postMessage({ type: "exportZipData", items: payload });
    }
    if (msg.type === "cancel") {
        figma.closePlugin();
    }
};
