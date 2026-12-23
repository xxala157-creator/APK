(function (global) {
  class NetworkClient {
    constructor(onMessage, onStatus) {
      this.ws = null;
      this.offlineEngine = null;
      this.isOffline = false;
      this.onMessage = onMessage;
      this.onStatus = onStatus;
      this.connected = false;
    }

    connectSolo(authPayload) {
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
      }
      if (this.offlineEngine) {
        this.offlineEngine.stop();
      }
      this.isOffline = true;
      this.connected = true;
      this.offlineEngine = new global.OpenWorld.OfflineGameEngine(this.onMessage);
      this.onStatus('connected');
      this.offlineEngine.start(authPayload);
    }

    connect(url, authPayload) {
      this.isOffline = false;
      if (this.offlineEngine) {
        this.offlineEngine.stop();
        this.offlineEngine = null;
      }
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
      }
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.connected = true;
        this.onStatus('connected');
        this.send({ type: 'auth', ...authPayload });
      };

      this.ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this.onMessage(msg);
        } catch (_) {}
      };

      this.ws.onerror = () => {
        this.onStatus('error');
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.onStatus('disconnected');
      };
    }

    send(obj) {
      if (this.isOffline && this.offlineEngine) {
        this.offlineEngine.handleClientMessage(obj);
        return;
      }
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(obj));
      }
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.NetworkClient = NetworkClient;
})(window);
