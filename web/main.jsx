// On a wide window, show the app inside a phone-sized frame so that
// Dimensions reports a phone width.
if (window.self === window.top && window.innerWidth > 500) {
  const frame = document.createElement('iframe');
  frame.src = window.location.href;
  frame.title = 'Momkidcare';
  frame.style.cssText =
    'width:390px;height:min(844px,100%);border:0;border-radius:12px;background:#fff';
  document.body.className = 'frame';
  document.getElementById('root').replaceWith(frame);
} else {
  Promise.all([import('react-native'), import('../App')]).then(([{AppRegistry}, app]) => {
    AppRegistry.registerComponent('nannyApp', () => app.default);
    AppRegistry.runApplication('nannyApp', {rootTag: document.getElementById('root')});
  });
}
