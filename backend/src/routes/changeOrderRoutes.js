const express = require('express');
const router = express.Router();
const changeOrderController = require('../controllers/changeOrderController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.post('/:changeOrderId/respond', changeOrderController.respondToChangeOrder);
router.patch('/:changeOrderId/payment', changeOrderController.recordPayment);
router.post('/:changeOrderId/checkout', changeOrderController.createCheckoutSession);

module.exports = router;
