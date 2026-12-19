const express = require('express');
const router = express.Router();
const changeOrderController = require('../controllers/changeOrderController');

router.post('/stripe/webhook', (req, res, next) =>
  changeOrderController.handleStripeWebhook(req, res, next)
);

module.exports = router;
