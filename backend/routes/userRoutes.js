const express = require('express');
const userController = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', userController.listUsers);
router.get('/:id/activity', userController.getUserActivity);
router.patch('/:id/status', userController.updateUserStatus);
router.patch('/:id/role', userController.updateUserRole);

module.exports = router;
