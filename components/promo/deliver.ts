/** Ways an image leaves the browser. Each returns what happened, so the caller can say it in words. */

export function downloadBlob(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Some browsers start reading the blob only after the click returns
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const canCopyImage = (): boolean => typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write);

/** Takes a promise so Safari, which demands the call inside the click, accepts an image still being drawn. */
export async function copyImage(blob: Promise<Blob>): Promise<boolean> {
    try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return true;
    } catch {
        return false;
    }
}

export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

/** True on phones and the few desktops whose share sheet takes files. */
export function canShareFiles(): boolean {
    if (typeof navigator.canShare !== 'function') return false;
    return navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });
}

/** Closing the share sheet is a choice, not a failure. */
export async function shareImage(blob: Blob, name: string, text: string): Promise<'shared' | 'dismissed' | 'failed'> {
    try {
        await navigator.share({ files: [new File([blob], name, { type: 'image/png' })], text });
        return 'shared';
    } catch (error) {
        return error instanceof DOMException && error.name === 'AbortError' ? 'dismissed' : 'failed';
    }
}

const PRINT_PAGE = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>Cartaz A4</title>
<style>@page{size:A4 portrait;margin:0}html,body{margin:0;background:#fff}img{display:block;width:210mm;height:296.9mm}</style></head><body></body></html>`;

/** Opens the window inside the click (or the browser blocks it) and prints once the sheet is decoded. */
export async function printSheet(render: () => Promise<Blob>, alt: string): Promise<boolean> {
    const win = window.open('', '_blank');
    if (!win) return false;
    win.document.open();
    win.document.write(PRINT_PAGE);
    win.document.close();
    let url: string | undefined;
    try {
        url = URL.createObjectURL(await render());
        const image = win.document.createElement('img');
        image.alt = alt;
        image.src = url;
        win.document.body.appendChild(image);
        await image.decode();
        win.focus();
        win.print();
        return true;
    } catch (error) {
        win.close();
        throw error;
    } finally {
        const done = url;
        if (done) setTimeout(() => URL.revokeObjectURL(done), 60_000);
    }
}
