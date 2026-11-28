/**
 * src/utils/eventBus.js - Central Event Bus for Decoupled Log & Progress Streaming
 */
const EventEmitter = require('events');

class OutreachEventBus extends EventEmitter {
  constructor() {
    super();
    // Increase listener limit for multiple SSE connections
    this.setMaxListeners(100);
  }

  log(type, text) {
    const timestamp = new Date().toLocaleTimeString();
    this.emit('log', { type, text, timestamp });
  }

  progress(channel, data) {
    this.emit(channel, data);
  }
}

const eventBus = new OutreachEventBus();
module.exports = eventBus;
