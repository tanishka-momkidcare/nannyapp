export default {
  getCurrentPosition: (...args) => navigator.geolocation.getCurrentPosition(...args),
  watchPosition: (...args) => navigator.geolocation.watchPosition(...args),
  clearWatch: id => navigator.geolocation.clearWatch(id),
  requestAuthorization: success => success?.(),
  setRNConfiguration: () => {},
  stopObserving: () => {},
};
