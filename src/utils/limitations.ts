export const CAPTURE_LIMITATION =
  'API Lens observes fetch and XMLHttpRequest calls started by page JavaScript. It does not capture navigations, images, scripts, stylesheets, WebSockets, or requests started by a service worker. Cross-origin responses without CORS can hide status, headers, and body. Reloading or leaving the page stops monitoring until you start it again.';
