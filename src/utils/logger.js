const isDevelopment = __DEV__;

class Logger {
  constructor() {
    this.logs = [];
    this.MAX_LOGS = 500;
  }

  _formatMessage(level, module, message) {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level}] [${module}]: ${message}`;
  }

  _log(level, module, message, data = null) {
    const formattedMessage = this._formatMessage(level, module, message);
    this.logs.push({ level, module, message, data, timestamp: new Date().toISOString() });
    if (this.logs.length > this.MAX_LOGS) {
      this.logs.shift();
    }
    if (isDevelopment || level === 'ERROR') {
      const consoleMethod = level === 'ERROR' ? 'error' : (level === 'WARN' ? 'warn' : 'log');
      if (data) {
        console[consoleMethod](formattedMessage, data);
      } else {
        console[consoleMethod](formattedMessage);
      }
    }
  }

  info(module, message, data) { this._log('INFO', module, message, data); }
  warn(module, message, data) { this._log('WARN', module, message, data); }
  error(module, message, data) { this._log('ERROR', module, message, data); }

  exportLogs() {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const logger = new Logger();
