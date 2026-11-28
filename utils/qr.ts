import qrcode from 'qrcode-generator';

/**
 * A QR code as one SVG path, so the venue screen (React) and the printed
 * sheets (plain HTML) draw the same code without an image or a canvas.
 * Error correction M survives a glossy TV and a creased sheet of paper.
 */
export interface QrShape {
    /** Modules per side, including the 4-module quiet zone. */
    size: number;
    path: string;
}

const QUIET_ZONE = 4;

export function qrShape(text: string): QrShape {
    const qr = qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
    const count = qr.getModuleCount();
    const parts: string[] = [];
    for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
            if (qr.isDark(row, col)) parts.push(`M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`);
        }
    }
    return { size: count + QUIET_ZONE * 2, path: parts.join('') };
}

/** The same code as an inline SVG string, for the print window. */
export function qrSvg(text: string, label: string): string {
    const { size, path } = qrShape(text);
    const safeLabel = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${safeLabel}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}

/** "example.pt/events/…/torneio": the link as people would type it. */
export const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '');
