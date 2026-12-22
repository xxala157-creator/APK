(function (global) {
  class NetworkClient {
    constructor(onMessage, onStatus) {
      this.ws = null;
      this.onMessage = onMessage;
      this.onStatus = onStatus;
      this.connected = false;
    }

    connect(url, authPayload) {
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
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(obj));
      }
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.NetworkClient = NetworkClient;
})(window);
