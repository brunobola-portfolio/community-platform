import React, { useMemo } from 'react';
import { qrShape } from '../../utils/qr';
import { cn } from '../../utils/cn';

interface LiveQrProps {
    url: string;
    label?: string;
    className?: string;
}

/** A QR code to the live page; white on purpose, since phone cameras read dark on light best. */
export const LiveQr: React.FC<LiveQrProps> = ({ url, label = 'Código QR da classificação ao vivo', className }) => {
    const { size, path } = useMemo(() => qrShape(url), [url]);
    return (
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={cn('rounded-xl bg-white', className)}>
            <rect width={size} height={size} fill="#fff" />
            <path d={path} fill="#000" />
        </svg>
    );
};
