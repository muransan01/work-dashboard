// src/routes/employeeRoutes.js
const express = require('express');
const router = express.Router();
const employeeController = require('./employeeController');
const { requireAuth, requireEmployeeProjectAccess } = require('./auth');

router.put('/:id', requireAuth, requireEmployeeProjectAccess, employeeController.updateEmployee);
router.post('/:id/resign', requireAuth, requireEmployeeProjectAccess, employeeController.resignEmployee);
router.delete('/:id', requireAuth, requireEmployeeProjectAccess, employeeController.deleteEmployee);
router.put('/:id/pkwt', requireAuth, requireEmployeeProjectAccess, employeeController.togglePkwt);

module.exports = router;