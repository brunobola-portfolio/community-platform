// The films this folder can render. Every script takes a film's name as its first argument;
// without one it works on the tournaments film.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

// JPEG frames render four times faster than PNG and look the same, for a slightly larger file.
export const FILMS = {
  torneios: { dir: ".", captures: "out", video: "community-platform-film.mp4", poster: "poster.png", frames: "png", crf: 22, audio: "160k" },
  petanca: { dir: "petanca", captures: "out/petanca", video: "community-platform-petanca.mp4", poster: "petanca-poster.png", frames: "jpeg", crf: 28, audio: "128k" },
  consolacao: { dir: "consolacao", captures: "out/consolacao", video: "community-platform-consolacao.mp4", poster: "consolacao-poster.png", frames: "jpeg", crf: 24, audio: "160k", maxrate: 3600 },
};

/** Splits a command line into the film it names (or the default one) and the remaining arguments. */
export function pickFilm(argv) {
  const named = Object.hasOwn(FILMS, argv[0] ?? "");
  const name = named ? argv[0] : "torneios";
  const film = FILMS[name];
  return {
    film: {
      name,
      frames: film.frames, crf: film.crf, audio: film.audio, maxrate: film.maxrate ?? 2200,
      page: film.dir === "." ? "film.html" : `${film.dir}/film.html`,
      out: join(HERE, film.captures),
      video: join(HERE, "..", film.video),
      poster: join(HERE, "..", film.poster),
      timeline: () => import(`./${film.dir}/timeline.mjs`),
      stages: () => import(`./${film.dir}/stages.mjs`),
    },
    args: named ? argv.slice(1) : argv,
  };
}
