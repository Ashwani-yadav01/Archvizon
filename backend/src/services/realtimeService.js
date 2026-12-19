const { EventEmitter } = require('events');

class RealtimeService {
  constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(0);
  }

  emitToUser(userId, event, data = {}) {
    if (!userId) return;
    this.emitter.emit(`user:${userId.toString()}`, {
      event,
      data,
      timestamp: new Date().toISOString()
    });
  }

  emitToProject(projectId, event, data = {}) {
    if (!projectId) return;
    this.emitter.emit(`project:${projectId.toString()}`, {
      event,
      data,
      timestamp: new Date().toISOString()
    });
  }

  subscribeUser(userId, listener) {
    const channel = `user:${userId.toString()}`;
    this.emitter.on(channel, listener);
    return () => this.emitter.off(channel, listener);
  }

  subscribeProject(projectId, listener) {
    const channel = `project:${projectId.toString()}`;
    this.emitter.on(channel, listener);
    return () => this.emitter.off(channel, listener);
  }
}

module.exports = new RealtimeService();
