import { findCircles } from './detector.mjs?v=14c7f9ee2bc8';
self.onmessage = ({ data: { pixels, width, height } }) => {
  try {
    self.postMessage({ circles: findCircles(pixels, width, height) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
