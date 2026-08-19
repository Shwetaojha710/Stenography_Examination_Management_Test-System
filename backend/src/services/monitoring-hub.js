'use strict';

let io = null;

function attachIo(serverIo) {
  io = serverIo;
}

function emitMonitoringUpdate(row) {
  if (!io || !row) {
    return;
  }
  io.to('monitoring').emit('monitoring:update', row);
}

module.exports = {
  attachIo,
  emitMonitoringUpdate
};
