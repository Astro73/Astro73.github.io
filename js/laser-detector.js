// Flaga czy opencv zaladowane
window.cvReady = false;
window.onOpenCvReady = function() {
  console.log("[OpenCV] Loaded");
  window.cvReady = true;
};

class LaserDetector {
  constructor() {
    this.video = document.getElementById('video-feed');
    this.canvas = document.getElementById('debug-canvas');
    this.ctx = null; // context debug canvasu
    
    // Off-screen canvas dla wydajności 
    this.osCanvas = document.createElement('canvas');
    this.osCtx = this.osCanvas.getContext('2d', { willReadFrequently: true });
    
    this.isRunning = false;
    this.animationId = null;
    
    // FPS counting
    this.lastFrames = 0;
    this.lastTime = performance.now();
    this.fpsVal = document.getElementById('fps-val');
    
    // Threshhold dla CZERWONEGO lasera
    // Konfiguracja (można dodać ustawienia z UI)
    // HSV Ranges (w bibliotece OpenCV ranges: H(0-180), S(0-255), V(0-255))
    this.lowerRed1 = null; this.upperRed1 = null;
    this.lowerRed2 = null; this.upperRed2 = null;
    
    this.initMatrices();
  }
  
  initMatrices() {
    // Te macierze zainicjalizujemy gdy ruszy pętla i sprawdzimy że CV istnieje
  }

  start() {
    if (!window.AppCamera.isActive) {
      console.error("[LaserDetector] Wpierw odpal kamerę!");
      return;
    }
    
    if (this.isRunning) return;
    
    // Ustalanie rozmiarów wewnętrznych adekwatnych do Video 
    // dla poprawy wydajności przeskalujemy obróbkę do np. 320x240
    this.processWidth = 320;
    this.processHeight = 240;
    
    this.osCanvas.width = this.processWidth;
    this.osCanvas.height = this.processHeight;
    
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.ctx = this.canvas.getContext('2d');
    
    this.isRunning = true;
    this.loop();
  }

  stop() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  loop() {
    if (!this.isRunning) return;
    
    const now = performance.now();
    this.lastFrames++;
    if (now - this.lastTime >= 1000) {
      if(this.fpsVal) this.fpsVal.innerText = this.lastFrames;
      this.lastFrames = 0;
      this.lastTime = now;
    }
    
    this.processFrame();
    
    // Klatka po klatce
    this.animationId = requestAnimationFrame(() => this.loop());
  }

  processFrame() {
    if (!window.cvReady) return; // Jeśli OpenCV jeszcze nie pobrał się lub użyć fallbacka iteracyjnego Javascriptu
    
    try {
      // 1. Narysuj na offscreen
      this.osCtx.drawImage(this.video, 0, 0, this.processWidth, this.processHeight);
      
      // 2. Wciągnij w macierz OpenCV Image Data
      // Wymaga utworzenia cv.Mat jeśli nie istenieje
      const imgData = this.osCtx.getImageData(0, 0, this.processWidth, this.processHeight);
      const src = cv.matFromImageData(imgData);
      
      const mask = new cv.Mat();
      const hsv = new cv.Mat();
      
      // RGB to HSV
      cv.cvtColor(src, hsv, cv.COLOR_RGBA2RGB); // Pozbadź się Alphy
      cv.cvtColor(hsv, hsv, cv.COLOR_RGB2HSV);
      
      // === MAGIC BOUNDARIES ===
      // Jasny czerwony ma dwa zakresy HUE w 180stopniowej skali OpenCV! 
      // Zakres dolny 0-10 i górny 170-180. Saturation max, Value max (np S > 100, V > 220)
      let low1 = new cv.Mat(hsv.rows, hsv.cols, hsv.type(), [0, 100, 220, 0]);
      let high1 = new cv.Mat(hsv.rows, hsv.cols, hsv.type(), [10, 255, 255, 0]);
      
      let low2 = new cv.Mat(hsv.rows, hsv.cols, hsv.type(), [170, 100, 220, 0]);
      let high2 = new cv.Mat(hsv.rows, hsv.cols, hsv.type(), [180, 255, 255, 0]);
      
      const mask1 = new cv.Mat();
      const mask2 = new cv.Mat();
      
      cv.inRange(hsv, low1, high1, mask1);
      cv.inRange(hsv, low2, high2, mask2);
      
      // Suma zakresów (OR)
      cv.bitwise_or(mask1, mask2, mask);
      
      // Zmniejszmy "szum" (Dilation / Erosion wprawdzie ciężkie dla tel)
      // Alternatywnie: Momentary
      let M = cv.moments(mask);
      
      // Czy znalazło plamkę?  m00 to area
      if (M.m00 > 10) { // minimum parę pikseli
         let cx = M.m10 / M.m00;
         let cy = M.m01 / M.m00;
         
         // Znalazło -> koordynaty w ujęciu processWidth / processHeight
         // Wyślij do Serwera natychmiastowo! Znormalizowane od 0.0 do 1.0!
         let normX = cx / this.processWidth;
         let normY = cy / this.processHeight;
         
         // Send to Websocket
         if (window.AppWS && window.AppWS.isConnected) {
            window.AppWS.send({
              type: 'hit',
              x: normX,
              y: normY,
              t: Date.now()
            });
         }
         
         // Zaznacz na ekranie dla weryfikacji usera:
         this.drawDebugCrosshair(normX, normY);
      } else {
         // wyczyść ekran debuga
         this.ctx.clearRect(0,0, this.canvas.width, this.canvas.height);
      }
      
      // Clean up memory MATS
      src.delete(); mask.delete(); hsv.delete();
      low1.delete(); high1.delete(); low2.delete(); high2.delete();
      mask1.delete(); mask2.delete();

    } catch (err) {
      console.error("[LaserDetector] Błąd w pętli CV", err);
      this.stop(); // awaryjne zatrzymanie
    }
  }
  
  drawDebugCrosshair(nx, ny) {
    this.ctx.clearRect(0,0, this.canvas.width, this.canvas.height);
    
    let x = nx * this.canvas.width;
    let y = ny * this.canvas.height;
    
    this.ctx.strokeStyle = '#4ade80';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(x, y, 15, 0, 2*Math.PI);
    this.ctx.moveTo(x - 20, y);
    this.ctx.lineTo(x + 20, y);
    this.ctx.moveTo(x, y - 20);
    this.ctx.lineTo(x, y + 20);
    this.ctx.stroke();
  }
}

window.AppDetector = new LaserDetector();
