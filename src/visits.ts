/** Which site to count visits for on Cloudflare Web Analytics. It's sent by every visitor's browser, so it isn't a secret. */
const SITE = "4d71e9a0fad34bad90317cc614449610";

// Counts visits without cookies, and only on the real site.
if (location.hostname === "lofirooms.online") {
  const script = document.createElement("script");
  script.defer = true;
  script.src = "https://static.cloudflareinsights.com/beacon.min.js";
  script.dataset.cfBeacon = JSON.stringify({ token: SITE });
  document.head.appendChild(script);
}

export {};
