// src/routes/projectRoutes.js
const express = require('express');
const multer = require('multer');
const router = express.Router();
const projectController = require('./projectController');
const uploadController = require('./uploadController');
const { requireAuth, requireRole, requireProjectAccess } = require('./auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Number(process.env.UPLOAD_MAX_BYTES || 10 * 1024 * 1024) },
  fileFilter: (req, file, cb) => {
    const okExt = /\.(xlsx|xls)$/i.test(file.originalname || '');
    const okMime = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
      'application/octet-stream', // beberapa browser kirim ini untuk .xlsx
    ].includes(file.mimetype);
    if (okExt && okMime) return cb(null, true);
    cb(new Error('Hanya file .xlsx atau .xls yang diperbolehkan.'));
  },
});

// Wrapper supaya error multer (file terlalu besar / tipe salah) keluar sebagai JSON rapi,
// bukan HTML default Express.
function uploadSingle(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message || 'Gagal mengunggah file.' });
    next();
  });
}

router.get('/', requireAuth, projectController.listProjects);
router.post('/', requireAuth, requireRole('superadmin'), projectController.createProject);

router.post(
  '/upload-template',
  requireAuth, requireRole('superadmin'),
  uploadSingle,
  uploadController.uploadTemplate
);

router.post('/:id/fulfillment', requireAuth, requireRole('superadmin'), projectController.addFulfillment);
router.put('/fulfillment/:id', requireAuth, requireRole('superadmin'), projectController.updateFulfillment);
router.delete('/fulfillment/:id', requireAuth, requireRole('superadmin'), projectController.deleteFulfillment);
router.delete('/:id', requireAuth, requireRole('superadmin'), projectController.deleteProject);

router.put('/:id/closing', requireAuth, requireProjectAccess, projectController.toggleClosing);

router.get('/:id', requireAuth, requireProjectAccess, projectController.getProjectDetail);
router.put('/:id', requireAuth, requireRole('superadmin'), projectController.updateProject);

module.exports = router;