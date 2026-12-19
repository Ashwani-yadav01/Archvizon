const changeOrderService = require('../services/changeOrderService');
const { sendSuccess } = require('../utils/response');

class ChangeOrderController {
  async getProjectChangeOrders(req, res, next) {
    try {
      const result = await changeOrderService.getProjectChangeOrders(req.user, req.params.projectId);
      return sendSuccess(res, 200, 'Project change orders retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async createChangeOrder(req, res, next) {
    try {
      const changeOrder = await changeOrderService.createChangeOrder(
        req.user,
        req.params.projectId,
        req.body
      );
      return sendSuccess(res, 201, 'Change Order created and sent for client approval', { changeOrder });
    } catch (error) {
      next(error);
    }
  }

  async respondToChangeOrder(req, res, next) {
    try {
      const changeOrder = await changeOrderService.respondToChangeOrder(
        req.user,
        req.params.changeOrderId,
        req.body
      );
      return sendSuccess(res, 200, `Change Order ${changeOrder.status.toLowerCase()} successfully`, { changeOrder });
    } catch (error) {
      next(error);
    }
  }

  async recordPayment(req, res, next) {
    try {
      const changeOrder = await changeOrderService.recordPayment(
        req.user,
        req.params.changeOrderId,
        req.body
      );
      return sendSuccess(res, 200, 'Change Order payment status updated', { changeOrder });
    } catch (error) {
      next(error);
    }
  }

  async createCheckoutSession(req, res, next) {
    try {
      const session = await changeOrderService.createStripeCheckoutSession(
        req.user,
        req.params.changeOrderId,
        req.body || {}
      );
      return sendSuccess(res, 200, 'Checkout session initialized', session);
    } catch (error) {
      next(error);
    }
  }

  async handleStripeWebhook(req, res, next) {
    try {
      const result = await changeOrderService.handleStripeWebhook(
        req.rawBody,
        req.headers['stripe-signature']
      );
      return sendSuccess(res, 200, 'Webhook processed', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ChangeOrderController();
