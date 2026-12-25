import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { chatPreflight, chatStream } from "./aiStream";
import { sharePage } from "./share";

const http = httpRouter();
auth.addHttpRoutes(http);

// Link previews for shared content; the web server forwards crawler requests
// for these pages here (see docs/SHARING.md)
http.route({ pathPrefix: "/share/events/", method: "GET", handler: sharePage });
http.route({ pathPrefix: "/share/blog/", method: "GET", handler: sharePage });
http.route({ pathPrefix: "/share/clubes/", method: "GET", handler: sharePage });
http.route({ pathPrefix: "/share/sorteios/", method: "GET", handler: sharePage });

// The assistant's answers as they are written; the browser calls it from the site's own origin
http.route({ path: "/assistant/chat", method: "POST", handler: chatStream });
http.route({ path: "/assistant/chat", method: "OPTIONS", handler: chatPreflight });

export default http;
