// src/routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('./userController');
const { requireAuth, requireRole } = require('./auth');

router.get('/', requireAuth, userController.listUsers);
router.post('/', requireAuth, requireRole('superadmin'), userController.createUser);
router.put('/:id', requireAuth, requireRole('superadmin'), userController.updateUser);
router.delete('/:id', requireAuth, requireRole('superadmin'), userController.deleteUser);

module.exports = router;