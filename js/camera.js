class CameraSystem {
  constructor() {
    this.videoElement = document.getElementById('video-feed');
    this.stream = null;
    this.isActive = false;
  }

  async startCamera() {
    if (this.isActive) return;

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Twoja przeglądarka blokuje kamerę. Używasz połączenia 'http://' bez HTTPS lub aplikacja działa na iOS/Safari. (Wymagany certyfikat SSL lub flaga w Chrome na Androidzie)");
      }

      // Prosimy o tylni aparat w rozdzielczości wystarczającej do trackingu (VGA lub 720p)
      // Zależy nam na wydajności, a nie wysokiej jakoścości zdjęcia.
      const constraints = {
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 }
        },
        audio: false
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.videoElement.srcObject = this.stream;
      
      // Wait for video to start playing
      await new Promise(resolve => {
        this.videoElement.onloadedmetadata = () => {
          this.videoElement.play();
          resolve();
        };
      });

      this.isActive = true;
      console.log(`[Camera] Zaczęto stream: ${this.videoElement.videoWidth}x${this.videoElement.videoHeight}`);
      
      return true;

    } catch (err) {
      console.error("[Camera] Error starting camera:", err);
      alert("Odnośnie błędu aparatu: " + err.message);
      return false;
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.videoElement.srcObject = null;
      this.isActive = false;
      this.stream = null;
    }
  }
}

// Global instancja
window.AppCamera = new CameraSystem();
