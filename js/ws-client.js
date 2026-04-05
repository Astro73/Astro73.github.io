class WSClient {
  constructor() {
    this.socket = null;
    this.serverUrl = null;
    this.isConnected = false;
    
    // UI elements
    this.dot = document.getElementById('ws-dot');
    this.statusText = document.getElementById('ws-status');
  }

  connect(url) {
    if (this.socket && this.isConnected) {
      this.socket.close();
    }
    
    this.serverUrl = url;
    this.updateStatus("Łączenie...", "disconnected");
    
    try {
      this.socket = new WebSocket(url);
      
      this.socket.onopen = () => {
        console.log(`[WS] Connected to ${url}`);
        this.isConnected = true;
        this.updateStatus("Połączono z PC", "connected");
        
        // Wyślij powitanie
        this.send({ type: "hello", role: "tracker" });
      };
      
      this.socket.onclose = () => {
        console.log("[WS] Disconnected");
        this.isConnected = false;
        this.updateStatus("Rozłączono", "disconnected");
      };
      
      this.socket.onerror = (err) => {
        console.error("[WS] Error", err);
        this.isConnected = false;
        this.updateStatus("Błąd połączenia", "disconnected");
      };
      
      this.socket.onmessage = this.handleMessage.bind(this);
      
    } catch (e) {
      console.error("[WS] Exception during connect", e);
      this.updateStatus("Zły adres URI", "disconnected");
    }
  }

  handleMessage(event) {
    try {
      const data = JSON.parse(event.data);
      console.log("[WS] Otrzymano:", data);
      
      // Obsługa komend z PC
      if (data.type === "calibrate") {
        this.showCalibration(data.step);
      } else if (data.type === "calibration_done") {
        this.hideCalibration();
      }
    } catch (e) {
      console.error("[WS] Złe dane otrzymane:", event.data);
    }
  }
  
  showCalibration(stepName) {
    const pnl = document.getElementById('calibration-alert');
    const txt = document.getElementById('calibration-instruction');
    pnl.classList.remove('hidden');
    txt.innerText = `Krok: ${stepName}. Wyceluj laser na wyświetlany punkt.`;
  }
  
  hideCalibration() {
    const pnl = document.getElementById('calibration-alert');
    pnl.classList.add('hidden');
  }

  send(dataObj) {
    if (this.isConnected && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(dataObj));
    }
  }
}

// Global instancja
window.AppWS = new WSClient();

// update UI helper
WSClient.prototype.updateStatus = function(text, cls) {
  if(this.statusText) this.statusText.innerText = text;
  if(this.dot) {
    this.dot.className = `dot ${cls}`;
  }
};
