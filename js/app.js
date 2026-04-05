document.addEventListener('DOMContentLoaded', () => {

  const btnConnect = document.getElementById('btn-connect');
  const btnStartCam = document.getElementById('btn-start-camera');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const ipInput = document.getElementById('server-ip');

  btnConnect.addEventListener('click', () => {
    const ip = ipInput.value.trim();
    if (ip) {
      window.AppWS.connect(ip);
    }
  });

  btnStartCam.addEventListener('click', async () => {
    // Odpal kamerę
    const started = await window.AppCamera.startCamera();
    
    // Jeżeli się odpaliło i OpenCV żyje to możemy odpalić pętle sprawdzającą 
    if (started) {
       // Czekaj na doładowanie biblioteki na darmowych zasobach 
       const attemptStartTracker = setInterval(() => {
          if (window.cvReady) {
             clearInterval(attemptStartTracker);
             window.AppDetector.start();
             btnStartCam.innerText = "Kamer i Traker działają";
             btnStartCam.disabled = true;
          }
       }, 500);
    }
  });

  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.log(`Zablokowany full ekran: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
  });

  // WakeLock: prevent ekran od wyłączenie się podczas strzelania (kompatybilne min. z chrome / android)
  let wakeLock = null;
  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLock = await navigator.wakeLock.request('screen');
        console.log('Screen Wake Lock aktywny.');
      }
    } catch (err) {
      console.error(`${err.name}, ${err.message}`);
    }
  };
  requestWakeLock();
  
  // Wznów po zminimalizowaniu
  document.addEventListener('visibilitychange', () => {
    if (wakeLock !== null && document.visibilityState === 'visible') {
      requestWakeLock();
    }
  });

});
