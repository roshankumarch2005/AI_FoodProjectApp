const { EventEmitter } = require("events");

class OrderEventHub extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(200);
    this.activeStreams = 0;
  }

  channel(orderId) {
    return `order:${String(orderId)}`;
  }

  emitOrderUpdate(order) {
    if (!order?._id) return;
    this.emit(this.channel(order._id), {
      orderId: String(order._id),
      orderStatus: order.orderStatus,
      statusHistory: order.statusHistory || [],
      deliveredAt: order.deliveredAt || null,
      updatedAt: new Date().toISOString(),
    });
  }
}

module.exports = new OrderEventHub();
