/** Web pages, maps and banner ads. */
import { pictureName, type BlockCode, type BlockCodeTable } from "./block-code";

export const ONLINE_VIEW_BLOCKS: BlockCodeTable = {
  webViewLoadUrl: ([view, address]) => `${view}.loadUrl(${address});`,
  webViewGetUrl: ([view]) => `${view}.getUrl()`,
  webViewSetCacheMode: ([view, mode]) => `${view}.getSettings().setCacheMode(WebSettings.${mode});`,
  webViewCanGoBack: ([view]) => `${view}.canGoBack()`,
  webViewCanGoForward: ([view]) => `${view}.canGoForward()`,
  webViewGoBack: ([view]) => `${view}.goBack();`,
  webViewGoForward: ([view]) => `${view}.goForward();`,
  webViewClearCache: ([view]) => `${view}.clearCache(true);`,
  webViewClearHistory: ([view]) => `${view}.clearHistory();`,
  webViewStopLoading: ([view]) => `${view}.stopLoading();`,
  webViewZoomIn: ([view]) => `${view}.zoomIn();`,
  webViewZoomOut: ([view]) => `${view}.zoomOut();`,

  mapViewSetMapType: onMap(([, type]) => `setMapType(GoogleMap.${type})`),
  mapViewMoveCamera: onMap(([, latitude, longitude]) => `moveCamera(${latitude}, ${longitude})`),
  mapViewZoomTo: onMap(([, zoom]) => `zoomTo(${zoom})`),
  mapViewZoomIn: onMap(() => "zoomIn()"),
  mapViewZoomOut: onMap(() => "zoomOut()"),
  mapViewAddMarker: onMap(
    ([, id, latitude, longitude]) => `addMarker(${id}, ${latitude}, ${longitude})`,
  ),
  mapViewSetMarkerInfo: onMap(
    ([, id, title, details]) => `setMarkerInfo(${id}, ${title}, ${details})`,
  ),
  mapViewSetMarkerPosition: onMap(
    ([, id, latitude, longitude]) => `setMarkerPosition(${id}, ${latitude}, ${longitude})`,
  ),
  mapViewSetMarkerColor: onMap(
    ([, id, color, opacity]) =>
      `setMarkerColor(${id}, BitmapDescriptorFactory.${color}, ${opacity})`,
  ),
  mapViewSetMarkerIcon: onMap(
    ([, id, picture]) => `setMarkerIcon(${id}, R.drawable.${pictureName(picture).toLowerCase()})`,
  ),
  mapViewSetMarkerVisible: onMap(([, id, isOn]) => `setMarkerVisible(${id}, ${isOn})`),

  adViewLoadAd: ([view], { scope }) => {
    const testDevices = scope.facts.adTestDevices
      .map((device) => `.addTestDevice("${device}")\n`)
      .join("");
    return `${view}.loadAd(new AdRequest.Builder()${testDevices}.build());`;
  },
};

/** Sketchware Pro generates a controller next to every map, and the blocks talk to that. */
function onMap(call: Exclude<BlockCode, string>): BlockCode {
  return (values, context) => `_${values[0]}_controller.${call(values, context)};`;
}
