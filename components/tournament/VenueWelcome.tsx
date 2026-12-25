import React from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import { shortUrl } from '../../utils/qr';
import { LiveQr } from './LiveQr';

const BigQr: React.FC<{ url: string }> = ({ url }) => (
    <figure className="flex flex-col items-center gap-4">
        <LiveQr url={url} className="h-56 w-56 p-3 md:h-80 md:w-80" />
        <figcaption className="text-center">
            <span className="block text-2xl font-semibold text-white">Siga no telemóvel</span>
            <span className="block text-lg text-slate-400">Aponte a câmara ao código</span>
        </figcaption>
    </figure>
);

/** Before the draw: what, when and where, and the code to follow it on a phone. */
export const WelcomeSlide: React.FC<{ when: string; location?: string; url: string }> = ({ when, location, url }) => (
    <div className="flex min-h-full flex-col items-center justify-center gap-8 text-center lg:h-full lg:flex-row lg:gap-16 lg:text-left">
        <div className="max-w-3xl space-y-6">
            <p className="flex items-center justify-center gap-4 text-2xl font-semibold text-white md:text-5xl lg:justify-start"><CalendarDays size={44} aria-hidden="true" className="shrink-0 text-brand-300" /> {when}</p>
            {location && <p className="flex items-center justify-center gap-4 text-xl text-slate-200 md:text-4xl lg:justify-start"><MapPin size={40} aria-hidden="true" className="shrink-0 text-brand-300" /> {location}</p>}
            <p className="text-lg leading-relaxed text-slate-400 md:pt-4 md:text-3xl">Os jogos e a classificação aparecem aqui assim que o sorteio estiver feito.</p>
        </div>
        <BigQr url={url} />
    </div>
);

/** Once a cycle: the code at full size, for whoever arrived late or sits at the back. */
export const PhoneSlide: React.FC<{ url: string }> = ({ url }) => (
    <div className="flex min-h-full flex-col items-center justify-center gap-8 text-center lg:h-full lg:flex-row lg:gap-16 lg:text-left">
        <div className="max-w-3xl space-y-6">
            <p className="font-serif text-3xl font-bold md:text-5xl text-white">A classificação no seu telemóvel</p>
            <ol className="space-y-3 text-xl text-slate-200 md:text-3xl">
                <li><span className="mr-3 font-bold text-brand-300">1</span>Abra a câmara do telemóvel</li>
                <li><span className="mr-3 font-bold text-brand-300">2</span>Aponte ao código</li>
                <li><span className="mr-3 font-bold text-brand-300">3</span>Toque no link que aparece</li>
            </ol>
            <p className="break-words pt-2 text-lg text-slate-400 md:text-2xl">ou abra <span className="text-white">{shortUrl(url)}</span></p>
        </div>
        <BigQr url={url} />
    </div>
);
