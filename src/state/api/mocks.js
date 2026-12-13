// Sample content for screens that read from the API: the place lists,
// attractions, the category counts on services, the home feed and favorites.
//
// Off by default, and always off in release builds, so those screens show the
// server's data or their loading, empty and error states. Set DEV_MOCKS to true
// locally to fill them while working on layouts. Screens with no API connection
// yet (profile lists; see docs/INTEGRATION_PLAN.md) show their sample content
// whatever this says.
const DEV_MOCKS = false;

export const USE_MOCKS = __DEV__ && DEV_MOCKS;
