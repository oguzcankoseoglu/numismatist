import { tr } from './language.mjs?v=14c7f9ee2bc8';

const $ = (id) => document.getElementById(id);
const stopTracks = (stream) => stream?.getTracks().forEach((track) => track.stop());

// Ask only on a user gesture. Stop a late permission grant even if the
// user has already dismissed the preview or left the tab.
export function enableCamera(input, status) {
  const panel = $('camera');
  const video = $('viewfinder');
  const shutter = $('shutter');
  const message = $('camera-state');
  const unavailable = tr(
    'Camera unavailable. Use Open photo to select a JPEG or PNG.',
    'Kamera nicht verfügbar. Unter „Foto wählen“ ein JPEG oder PNG auswählen.',
  );
  let session = 0;
  let timer;

  function disconnect() {
    clearTimeout(timer);
    shutter.disabled = true;
    const stream = video.srcObject;
    video.srcObject = null;
    stopTracks(stream);
  }
  function finish(error) {
    ++session;
    disconnect();
    if (panel.open) panel.close();
    if (error) {
      status.textContent = error;
      status.classList.add('error');
    }
  }

  $('cancel-camera').onclick = () => finish();
  panel.oncancel = (e) => {
    e.preventDefault();
    finish();
  };
  panel.onclose = () => {
    if (!panel.open) disconnect();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && panel.open) finish();
  });
  window.addEventListener('pagehide', () => {
    if (panel.open) finish();
  });

  $('capture').onclick = async () => {
    if (panel.open) return;
    if (window.self !== window.top) return finish(unavailable);
    if (!navigator.mediaDevices?.getUserMedia || typeof DataTransfer !== 'function') {
      // Phones without a live preview can use the native still-image picker.
      input.setAttribute('capture', 'environment');
      try {
        input.click();
      } finally {
        input.removeAttribute('capture');
      }
      return;
    }
    const token = ++session;
    const active = () => token === session && panel.open && !document.hidden;
    shutter.disabled = true;
    panel.showModal();
    message.textContent = tr('Waiting for camera…', 'Warte auf Kamera…');
    timer = setTimeout(() => {
      if (token === session) finish(unavailable);
    }, 45000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      if (!active()) return stopTracks(stream);
      video.srcObject = stream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener(
          'ended',
          () => {
            if (active() && video.srcObject === stream) finish(unavailable);
          },
          { once: true },
        );
      }
      await video.play();
      if (!active()) return;
      clearTimeout(timer);
      if (!video.videoWidth || !video.videoHeight) return finish(unavailable);
      message.textContent = tr('Live · no audio', 'Live · ohne Ton');
      shutter.disabled = false;
    } catch (error) {
      if (token === session)
        finish(
          error.name === 'NotAllowedError'
            ? tr(
                'Camera access is off. You can still use Open photo.',
                'Kein Kamerazugriff. „Foto wählen“ funktioniert weiterhin.',
              )
            : unavailable,
        );
    }
  };

  shutter.onclick = async () => {
    if (!panel.open || shutter.disabled || !video.srcObject) return;
    const token = session;
    shutter.disabled = true;
    const canvas = document.createElement('canvas');
    try {
      const ratio = Math.min(1, 2048 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * ratio);
      canvas.height = Math.round(video.videoHeight * ratio);
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      disconnect();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.96));
      if (token !== session || !panel.open) return;
      if (!blob) return finish(unavailable);
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], tr('tray.jpg', 'muenzen.jpg'), { type: 'image/jpeg' }));
      input.files = transfer.files;
      finish();
      // Same validation and manual "Scan photo" step as a device file.
      input.dispatchEvent(new Event('change'));
      input.form.querySelector('[type=submit]').focus();
    } catch {
      if (token === session) finish(unavailable);
    } finally {
      canvas.width = canvas.height = 0;
    }
  };
}
