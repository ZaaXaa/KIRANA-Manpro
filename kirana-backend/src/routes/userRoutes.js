const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate } = require('../middlewares/authMiddleware');
const { authorize } = require('../middlewares/roleMiddleware');

router.patch('/promote-organizer', authenticate, authorize('admin'), userController.promoteOrganizer);

module.exports = router;
